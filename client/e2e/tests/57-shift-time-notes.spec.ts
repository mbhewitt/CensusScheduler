import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  publishDrafts,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

// #432: a note edit on the Shift Types form didn't stick. A time with no date
// link came back with no date, so the whole save was refused; and two times
// with no instance name counted as duplicates of each other.
const SECOND = { timeId: 9_000_571, timePositionId: 9_000_572 };
const day = FUTURE_SHIFT.startTime.slice(0, 10);

test.describe("Shift-time notes from the Shift Types form (#432)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    // neither time has a date link or an instance name
    await insertFullShift(FUTURE_SHIFT);
    const db = getPool();
    await db.execute(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, start_time_text, end_time_text, remove_shift_time, add_shift_time)
       VALUES (?, ?, ?, ?, '15:00', '17:00', 0, 1)`,
      [SECOND.timeId, FUTURE_SHIFT.shiftNameId, `${day} 15:00`, `${day} 17:00`]
    );
    await db.execute(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 2, 0, 1)`,
      [SECOND.timePositionId, SECOND.timeId, FUTURE_SHIFT.positionTypeId]
    );
    await db.execute(
      "UPDATE op_shift_times SET start_time_text = '10:00', end_time_text = '14:00' WHERE shift_times_id = ?",
      [FUTURE_SHIFT.shiftTimesId]
    );
  });

  test.afterAll(async () => {
    const db = getPool();
    await db.execute(
      "DELETE FROM op_shift_time_position WHERE shift_times_id = ?",
      [SECOND.timeId]
    );
    await db.execute("DELETE FROM op_shift_times WHERE shift_times_id = ?", [
      SECOND.timeId,
    ]);
    await cleanupAllTestData();
    await closePool();
  });

  test("an edited note is saved and shows on the shift page", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);

    // the first time card's first unlabelled icon button is Edit
    await page
      .locator(".MuiCard-root")
      .filter({ hasText: "Instance" })
      .first()
      .locator("button.MuiIconButton-root:not([aria-label])")
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Notes").fill("E2E bring water");
    await dialog.getByRole("button", { name: "Update time" }).click();
    await expect(dialog).toBeHidden();

    await page.getByRole("button", { name: "Update shift type" }).click();
    await page.waitForURL(/\/shifts\/types$/);
    await publishDrafts(page);

    const [[row]] = await getPool().query<RowDataPacket[]>(
      "SELECT notes, start_time FROM op_shift_times WHERE shift_times_id = ?",
      [FUTURE_SHIFT.shiftTimesId]
    );
    expect(row).toMatchObject({
      notes: "E2E bring water",
      start_time: `${day} 10:00`,
    });

    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    await expect(page.getByText("E2E bring water")).toBeVisible();
  });
});
