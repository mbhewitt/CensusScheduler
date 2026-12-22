import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #633 "More like this": from a shift, the other times of the same type.
const volunteer = makeTestVolunteer({ shiftboardId: 9_000_580 });
const SECOND_TIME = 9_000_581;
const PLAIN = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_582,
  categoryName: "E2E Unlike Category",
  shiftNameId: 9_000_583,
  shiftName: "E2E Unlike Shift",
  shiftTimesId: 9_000_584,
  positionTypeId: 9_000_585,
  positionName: "E2E Unlike Position",
  timePositionId: 9_000_586,
};

test.describe("More like this (#633)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(PLAIN);
    // another time of the same shift type, the day after
    await db.query(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, remove_shift_time, add_shift_time)
       SELECT ?, shift_name_id, DATE_FORMAT(start_time + INTERVAL 1 DAY, '%Y-%m-%d %H:%i'),
         DATE_FORMAT(end_time + INTERVAL 1 DAY, '%Y-%m-%d %H:%i'), 0, 1
       FROM op_shift_times WHERE shift_times_id = ?`,
      [SECOND_TIME, FUTURE_SHIFT.shiftTimesId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 3, 0, 1)`,
      [9_000_587, SECOND_TIME, FUTURE_SHIFT.positionTypeId]
    );
  });

  // slow: signs in through the UI (the client session lives in localStorage)
  test.beforeEach(async ({ page }) => {
    test.slow();
    await signInAs(page, volunteer);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("opens the schedule on this shift type only", async ({ page }) => {
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    await page.getByRole("link", { name: "More E2E Future Shift shifts" }).click();
    await expect(page).toHaveURL(/\/shifts$/);
    await expect(
      page.getByRole("link", { name: /E2E Future Shift/ })
    ).toHaveCount(2);
    await expect(page.getByText("E2E Unlike Shift")).toHaveCount(0);

    // the filter is an ordinary one: removing it brings the rest back, and it
    // stays removed after a reload
    await page
      .locator(".MuiChip-root", { hasText: "E2E Future Shift" })
      .locator(".MuiChip-deleteIcon")
      .click();
    await expect(page.getByText("E2E Unlike Shift")).toBeVisible();
    await page.reload();
    await expect(page.getByText("E2E Unlike Shift")).toBeVisible();
  });
});
