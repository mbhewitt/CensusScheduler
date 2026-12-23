import { expect, request, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
  type TestShiftSetup,
} from "../helpers/db";
import { SHIFT_VOLUNTEER } from "../fixtures/test-data";

// #604: the least-full shifts ahead, on the Shifts page. No points change.
const DATE_ID = 9000920;
const shift = (
  n: number,
  slots: number,
  department = "E2E Testing"
): TestShiftSetup => ({
  categoryId: 9000920 + n,
  categoryName: `E2E Needed Category ${n}`,
  department,
  shiftNameId: 9000930 + n,
  shiftName: `E2E Needed Shift ${n}`,
  shiftTimesId: 9000940 + n,
  startTime: "2091-01-01 10:00",
  endTime: "2091-01-01 14:00",
  positionTypeId: 9000950 + n,
  positionName: `E2E Needed Position ${n}`,
  timePositionId: 9000960 + n,
  slots,
});
const HALF = shift(1, 2);
const EMPTY = shift(2, 4);
const FULL = shift(3, 1);
const TRAINING = shift(4, 5, "Training");

const clean = async () => {
  await cleanupAllTestData();
  await getPool().query("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
};

test.describe("Most needed right now (#604)", () => {
  test.beforeAll(async () => {
    await clean();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await getPool().query(
      "INSERT INTO op_dates (date_id, date, datename) VALUES (?, '2091-01-01', 'E2E needed day')",
      [DATE_ID]
    );
    for (const s of [HALF, EMPTY, FULL, TRAINING]) {
      await insertFullShift(s);
      await getPool().query(
        "UPDATE op_shift_times SET start_date_id = ? WHERE shift_times_id = ?",
        [DATE_ID, s.shiftTimesId]
      );
    }
    for (const s of [HALF, FULL])
      await insertVolunteerShift(
        SHIFT_VOLUNTEER.shiftboardId,
        s.timePositionId
      );
  });
  test.afterAll(async () => {
    await clean();
    await closePool();
  });

  test("ranks by how full a shift is and leaves out full ones and trainings", async ({
    page,
  }) => {
    const anyone = await request.newContext({
      baseURL: "http://localhost:3000",
    });
    const res = await anyone.get("/api/shifts/most-needed");
    expect(res.status()).toBe(200);
    const mine = ((await res.json()) as { id: number }[])
      .map((s) => s.id)
      .filter((id) => id >= 9000940 && id <= 9000949);
    expect(mine).toEqual([EMPTY.shiftTimesId, HALF.shiftTimesId]);

    await page.goto("/shifts");
    const card = page.getByRole("region", { name: "Most needed right now" });
    await expect(card).toContainText("0 of 4 filled");
    await expect(
      card.getByRole("link", { name: EMPTY.shiftName })
    ).toHaveAttribute("href", `/shifts/${EMPTY.shiftTimesId}/volunteers`);
    await expect(card).not.toContainText(FULL.shiftName);
  });
});
