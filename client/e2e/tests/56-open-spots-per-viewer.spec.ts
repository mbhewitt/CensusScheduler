import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #520 (Mew 2026-11-27): open-spot counts and the "requires role" gray-out are
// per viewer. A position counts as open only if the viewer holds its role.
const GATE_ROLE_ID = 9_000_550;
const without = makeTestVolunteer({ shiftboardId: 9_000_551 });
const holder = makeTestVolunteer({ shiftboardId: 9_000_552 });
const other = makeTestVolunteer({ shiftboardId: 9_000_553 });

// the only position the viewer qualifies for is full; the open one is gated
const GAP = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_554,
  categoryName: "E2E Gap Category",
  shiftNameId: 9_000_555,
  shiftName: "E2E Gap Shift",
  shiftTimesId: 9_000_556,
  positionTypeId: 9_000_557,
  positionName: "E2E Gap Plain",
  timePositionId: 9_000_558,
  slots: 1,
};
const GATED_TYPE = 9_000_559;
const GAP_GATED_SLOT = 9_000_560;

test.describe("Open spots per viewer (#520)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [without, holder, other]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertRole(GATE_ROLE_ID, "E2E Gate Keeper");
    await assignRole(holder.shiftboardId, GATE_ROLE_ID);
    await insertFullShift(GAP);
    await db.query(
      `INSERT INTO op_position_type (position_type_id, position, role_id, create_position)
       VALUES (?, 'E2E Gap Gated', ?, 1)`,
      [GATED_TYPE, GATE_ROLE_ID]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 2, 0, 1)`,
      [GAP_GATED_SLOT, GAP.shiftTimesId, GATED_TYPE]
    );
    await insertVolunteerShift(other.shiftboardId, GAP.timePositionId);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("without the role: counts skip the gated position and say why", async ({ page }) => {
    test.slow();
    await signInAs(page, without);
    const res = await page.request.get(
      `/api/volunteers/${without.shiftboardId}/shift-eligibility`
    );
    expect((await res.json())[GAP.shiftTimesId]).toEqual({
      isOpen: false,
      roles: ["E2E Gate Keeper"],
      slotsFilled: 1,
      slotsTotal: 1,
    });

    await page.goto("/shifts");
    const card = page.getByRole("link", { name: /E2E Gap Shift/ });
    await expect(card).toContainText("1 / 1 filled");
    await expect(card).toContainText("Requires the E2E Gate Keeper role");

    // the sign-up dialog still lists every position (Chipper 2026-10-18)
    await page.goto(`/shifts/${GAP.shiftTimesId}/volunteers`);
    await expect(page.getByText("E2E Gap Gated").first()).toBeVisible();
  });

  test("with the role: nothing to adjust, all spots count", async ({ page }) => {
    test.slow();
    await signInAs(page, holder);
    const res = await page.request.get(
      `/api/volunteers/${holder.shiftboardId}/shift-eligibility`
    );
    expect((await res.json())[GAP.shiftTimesId]).toBeUndefined();

    await page.goto("/shifts");
    const card = page.getByRole("link", { name: /E2E Gap Shift/ });
    await expect(card).toContainText("1 / 3 filled");
    await expect(card).not.toContainText("Requires the");
  });
});
