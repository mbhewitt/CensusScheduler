import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { ITEM_IDS, ITEMS } from "../../src/lib/trafficTamer";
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

// #959: the Traffic Tamer practice game. A miss comes back; getting every
// situation right records completion by granting its role (migration 158)
const ROLE = 2000158;
const API = "/api/training/game/traffic-tamer";

test.describe("traffic tamer practice (#959)", () => {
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
    await page.goto("/training/traffic-tamer");
    await page.getByRole("button", { name: "Start" }).click();

    // wrong, by tapping the picture: it says why and will come back
    await page.locator('[data-zone="c"]').click();
    await expect(page.getByText("Not that one")).toBeVisible();
    await expect(page.getByText("This one comes back later.")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();

    // then right all the way, the missed one last
    for (const id of [...ITEM_IDS.slice(1), ITEM_IDS[0]]) {
      const item = ITEMS.find((i) => i.id === id)!;
      await expect(page.getByRole("heading", { name: item.ask })).toBeVisible();
      await page
        .getByRole("button", { name: item.choices.find((c) => c.ok)!.text })
        .click();
      await expect(page.getByText("Right", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Next" }).click();
    }
    await expect(page.getByText("You handled every one")).toBeVisible();
    await expect(page.getByText(ITEMS[0].topic)).toBeVisible();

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

  test("linked from Training, the course and the sampling game", async ({
    page,
  }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    for (const path of ["/training", "/training/random-sampling"]) {
      await page.goto(path);
      await expect(
        page.getByRole("link", { name: /Traffic Tamer practice/ })
      ).toBeVisible();
    }
    await page.goto("/training/sampling-game");
    await expect(
      page.getByRole("tab", { name: /Traffic Tamer/ })
    ).toHaveAttribute("href", "/training/traffic-tamer");
  });
});
