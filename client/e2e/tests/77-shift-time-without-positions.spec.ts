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

// A shift time with no live positions was left out of the Shift Types form, so
// the next save of that type removed it (and replaced its instance name).
const DATE_ID = 9_000_771;
const NONE = 9_000_772; // never had a position
const REMOVED = 9_000_773; // its only position was removed
const REMOVED_POSITION = 9_000_774;
const day = FUTURE_SHIFT.startTime.slice(0, 10);

test.describe("Shift times with no positions survive a shift type save", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
    const db = getPool();
    await db.execute(
      `INSERT INTO op_dates (date_id, date, datename, create_date, delete_date)
       VALUES (?, ?, 'E2ENoPos', 1, 0)`,
      [DATE_ID, day]
    );
    for (const [timeId, instance, start, end] of [
      [NONE, "E2E never had positions", "15:00", "17:00"],
      [REMOVED, "E2E positions removed", "18:00", "19:00"],
    ]) {
      await db.execute(
        `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, shift_instance, remove_shift_time, add_shift_time)
         VALUES (?, ?, ?, ?, ?, 0, 1)`,
        [
          timeId,
          FUTURE_SHIFT.shiftNameId,
          `${day} ${start}`,
          `${day} ${end}`,
          instance,
        ]
      );
    }
    await db.execute(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 2, 1, 0)`,
      [REMOVED_POSITION, REMOVED, FUTURE_SHIFT.positionTypeId]
    );
    await db.execute(
      `UPDATE op_shift_times
       SET start_date_id = ?, end_date_id = ?,
         start_time_text = DATE_FORMAT(start_time, '%H:%i'),
         end_time_text = DATE_FORMAT(end_time, '%H:%i')
       WHERE shift_name_id = ?`,
      [DATE_ID, DATE_ID, FUTURE_SHIFT.shiftNameId]
    );
  });

  test.afterAll(async () => {
    const db = getPool();
    await db.execute(
      "DELETE FROM op_shift_time_position WHERE shift_times_id IN (?, ?)",
      [NONE, REMOVED]
    );
    await db.execute(
      "DELETE FROM op_shift_times WHERE shift_times_id IN (?, ?)",
      [NONE, REMOVED]
    );
    await db.execute("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
    await cleanupAllTestData();
    await closePool();
  });

  test("they are on the form, and saving it keeps them", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);
    await expect(page.getByRole("button", { name: "Add time" })).toBeVisible();
    await page.getByRole("button", { name: "Update shift type" }).click();
    await page.waitForURL(/\/shifts\/types$/);
    await publishDrafts(page);

    const [rows] = await getPool().query<RowDataPacket[]>(
      `SELECT shift_times_id, remove_shift_time, shift_instance
       FROM op_shift_times WHERE shift_times_id IN (?, ?)
       ORDER BY shift_times_id`,
      [NONE, REMOVED]
    );
    expect(rows).toEqual([
      {
        shift_times_id: NONE,
        remove_shift_time: 0,
        shift_instance: "E2E never had positions",
      },
      {
        shift_times_id: REMOVED,
        remove_shift_time: 0,
        shift_instance: "E2E positions removed",
      },
    ]);
    // the removed position stays removed
    const [[position]] = await getPool().query<RowDataPacket[]>(
      "SELECT remove_time_position FROM op_shift_time_position WHERE time_position_id = ?",
      [REMOVED_POSITION]
    );
    expect(position.remove_time_position).toBe(1);

    await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);
    await expect(page.getByLabel("Instance")).toHaveCount(3);
  });
});
