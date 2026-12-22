import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { ROUND_IDS, ROUNDS } from "../../src/lib/shiftTimeline";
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

// #967: the shift timeline practice game. A miss comes back; getting everything right records
// completion by granting its role (migration 160)
const ROLE = 2000160;
const API = "/api/training/game/shift-timeline";

const inOrder = (id: string) =>
  [...ROUNDS.find((r) => r.id === id)!.steps].sort((a, b) => a.rank - b.rank);
const tap = (page: Page, label: string) =>
  page.getByRole("button", { name: label, exact: true }).click();

// last step first, then the right order: finished, but not clean
const miss = async (page: Page) => {
  const steps = inOrder(ROUND_IDS[0]);
  await tap(page, steps[steps.length - 1].label);
  await expect(page.getByText("Not yet:")).toBeVisible();
  for (const s of steps) await tap(page, s.label);
  await expect(page.getByText("In order now")).toBeVisible();
};

const solve = async (page: Page, id: string) => {
  const round = ROUNDS.find((r) => r.id === id)!;
  await expect(page.getByRole("heading", { name: round.ask })).toBeVisible();
  for (const s of inOrder(id)) await tap(page, s.label);
  await expect(page.getByText("In order", { exact: true })).toBeVisible();
};

test.describe("the shift timeline practice game (#967)", () => {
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
    await page.goto("/training/shift-timeline");
    await page.getByRole("button", { name: "Start" }).click();

    // a miss first: it says so and comes back at the end
    await miss(page);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    for (const id of [...ROUND_IDS.slice(1), ROUND_IDS[0]]) {
      await solve(page, id);
      await page.getByRole("button", { name: "Next", exact: true }).click();
    }
    await expect(page.getByText("You know how a shift runs")).toBeVisible();
    await expect(page.getByText("Worth another look:")).toBeVisible();
    await expect(page.getByText(ROUNDS[0].topic)).toBeVisible();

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
        page.getByRole("link", { name: /Shift timeline practice/ })
      ).toBeVisible();
    }
  });
});
