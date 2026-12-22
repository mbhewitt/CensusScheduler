import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { newState, SCENARIOS } from "../../src/lib/samplingGame";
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

// #911: the Random Sampling practice game saves progress to the account and
// records a finished module by granting its role (migration 042)
const GATE_ROLE = 2000048;

test.describe("sampling game (#911)", () => {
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

  test("progress saves; finishing grants the role once", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    const api = "/api/training/game/gate";
    expect(await (await page.request.get(api)).json()).toEqual({
      completedAt: null,
      state: null,
    });
    // junk is refused; an unknown (forged or retired) situation is dropped
    const bad = await page.request.put(api, {
      data: JSON.stringify({
        state: { ...newState(), done: { "g.full": -1 } },
      }),
    });
    expect(bad.status()).toBe(400);
    const forged = await page.request.put(api, {
      data: JSON.stringify({ state: { ...newState(), done: { "g.won": 9 } } }),
    });
    expect(forged.status()).toBe(200);
    expect((await (await page.request.get(api)).json()).state.done).toEqual({});

    const half = { ...newState(), done: { "g.full": 1 } };
    const saved = await page.request.put(api, {
      data: JSON.stringify({ state: half }),
    });
    expect(await saved.json()).toEqual({ completedAt: null });
    expect((await (await page.request.get(api)).json()).state).toEqual(half);

    const done = Object.fromEntries(
      Object.keys(SCENARIOS.gate).map((id) => [id, 1])
    );
    const fin = await page.request.put(api, {
      data: JSON.stringify({ state: { ...half, done } }),
    });
    expect((await fin.json()).completedAt).toMatch(/^\d{4}-/);
    // a restart keeps the record
    const again = await page.request.put(api, {
      data: JSON.stringify({ state: newState() }),
    });
    expect((await again.json()).completedAt).toMatch(/^\d{4}-/);
    const [rows] = await getPool().query<RowDataPacket[]>(
      `SELECT add_role, remove_role FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = ?`,
      [ADMIN_VOLUNTEER.shiftboardId, GATE_ROLE]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ add_role: 1, remove_role: 0 });
  });

  test("UI: make a move, then the Airport tab", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/training/sampling-game");
    // how to play (first visit, or the button): more than one right answer
    // (tester 11/30)
    const go = page.getByRole("button", { name: "Let's go" });
    await expect(page.getByText(/% of situations handled/)).toBeVisible();
    if (await go.isVisible()) await go.click();
    await page.getByRole("button", { name: "How to play" }).click();
    await expect(page.getByText(/more than one right answer/)).toBeVisible();
    await go.click();
    await expect(
      page.getByRole("img", { name: "Clicker reads 0" })
    ).toBeVisible();
    // the vehicle pulls up, then the three moves show; any one gets a note
    await page.getByRole("button", { name: /Wave and click/ }).click();
    await expect(page.locator(".MuiAlert-message").first()).toBeVisible();
    await page.getByRole("tab", { name: /Airport/ }).click();
    await expect(page.getByText(/% of situations handled/)).toBeVisible();
    if (await go.isVisible()) await go.click();
    await expect(
      page.getByText(/Cards come from your Shift Lead|Interval card #/)
    ).toBeVisible();
  });
});
