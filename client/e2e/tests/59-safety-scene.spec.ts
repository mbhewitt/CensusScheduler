import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { SCENE_IDS, SCENES } from "../../src/lib/safetyScene";
import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";

// #967: the safety scene practice game. A miss comes back; getting everything right records
// completion by granting its role (migration 161)
const ROLE = 2000161;
const API = "/api/training/game/safety-scene";

const tap = (page: Page, art: string) =>
  page.locator(`[data-spot="${art}"]`).click();
const done = (page: Page) =>
  page.getByRole("button", { name: "I've found them all" }).click();

// tap something safe and leave the hazards
const miss = async (page: Page) => {
  await tap(page, SCENES[0].spots.find((s) => !s.hazard)!.art);
  await expect(page.getByText("That one is fine")).toBeVisible();
  await done(page);
  await expect(page.getByText("You found 0 of 3 unsafe things")).toBeVisible();
};

const solve = async (page: Page, id: string) => {
  const scene = SCENES.find((s) => s.id === id)!;
  await expect(page.getByRole("heading", { name: scene.ask })).toBeVisible();
  const [first, ...rest] = scene.spots.filter((s) => s.hazard);
  // the first by keyboard: every spot is a real button
  await page.locator(`[data-spot="${first.art}"]`).focus();
  await page.keyboard.press("Enter");
  for (const s of rest) await tap(page, s.art);
  await done(page);
  await expect(page.getByText("All found")).toBeVisible();
};

test.describe("the safety scene practice game (#967)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(ADMIN_VOLUNTEER);
    // signed BSA, so the app doesn't send them to sign it first
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  const roleRows = async () =>
    (
      await getPool().query<RowDataPacket[]>(
        `SELECT add_role, remove_role FROM op_volunteer_roles
         WHERE shiftboard_id = ? AND role_id = ?`,
        [ADMIN_VOLUNTEER.shiftboardId, ROLE]
      )
    )[0];

  test("the server checks what is saved", async ({ page }) => {
    expect((await page.request.get(API)).status()).toBe(401);
    await signInAs(page, ADMIN_VOLUNTEER);
    const bad = await page.request.put(API, {
      data: JSON.stringify({ state: { done: "everything" } }),
    });
    expect(bad.status()).toBe(400);
    await page.request.put(API, {
      data: JSON.stringify({ state: { done: ["made-up"] } }),
    });
    expect((await (await page.request.get(API)).json()).state).toEqual({
      done: [],
    });
    expect(await roleRows()).toHaveLength(0);
  });

  test("play a round with one miss to completion", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/training/safety-scene");
    await page.getByRole("button", { name: "Start" }).click();

    // a miss first: it says so and comes back at the end
    await miss(page);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    for (const id of [...SCENE_IDS.slice(1), SCENE_IDS[0]]) {
      await solve(page, id);
      await page.getByRole("button", { name: "Next", exact: true }).click();
    }
    await expect(page.getByText("You know what to watch for")).toBeVisible();
    await expect(page.getByText("Worth another look:")).toBeVisible();
    await expect(page.getByText(SCENES[0].topic)).toBeVisible();

    await expect
      .poll(async () => (await roleRows()).length)
      .toBeGreaterThan(0);
    expect((await roleRows())[0]).toMatchObject({
      add_role: 1,
      remove_role: 0,
    });
    expect((await (await page.request.get(API)).json()).completedAt).toMatch(
      /^\d{4}-/
    );
  });

  test("linked from Training and the course", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    for (const path of ["/training", "/training/random-sampling"]) {
      await page.goto(path);
      await expect(
        page.getByRole("link", { name: /Safety scene practice/ })
      ).toBeVisible();
    }
  });
});
