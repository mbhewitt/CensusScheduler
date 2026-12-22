import { expect, test } from "@playwright/test";

import {
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  SHIFT_VOLUNTEER,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #852: the server opens check-in when the roster shows the switch, one hour
// before the start; before that nobody can, the builtin Admin included
const headers = { cookie: buildSessionCookieHeader(1) };

test.describe("check-in window", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    for (const shift of [CURRENT_SHIFT, FUTURE_SHIFT]) {
      await insertFullShift(shift);
      await insertVolunteerShift(
        SHIFT_VOLUNTEER.shiftboardId,
        shift.timePositionId
      );
    }
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("refused before the window, open inside it", async ({ request }) => {
    const set = async (shift: typeof FUTURE_SHIFT, isCheckedIn: boolean) =>
      (
        await request.patch(`/api/shifts/${shift.shiftTimesId}/volunteers`, {
          data: JSON.stringify({
            isCheckedIn,
            shiftboardId: SHIFT_VOLUNTEER.shiftboardId,
            timePositionId: shift.timePositionId,
            updateType: "updateTypeCheckIn",
          }),
          headers,
        })
      ).status();
    const checkedIn = async () => {
      const [rows] = await getPool().query(
        `SELECT checked_in FROM op_volunteer_shifts
         WHERE shiftboard_id=? AND time_position_id=?`,
        [SHIFT_VOLUNTEER.shiftboardId, FUTURE_SHIFT.timePositionId]
      );
      return (rows as { checked_in: number }[])[0]?.checked_in;
    };
    // move the future shift's start relative to the playa clock
    const startsIn = (minutes: number) =>
      getPool().query(
        `UPDATE op_shift_times SET start_time =
           CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles') + INTERVAL ? MINUTE
         WHERE shift_times_id=?`,
        [minutes, FUTURE_SHIFT.shiftTimesId]
      );

    expect(await set(FUTURE_SHIFT, true)).toBe(403);
    await startsIn(90);
    expect(await set(FUTURE_SHIFT, true)).toBe(403);
    expect(await checkedIn()).toBe(0);
    // clearing a mark is never refused
    expect(await set(FUTURE_SHIFT, false)).toBe(200);

    await startsIn(30);
    expect(await set(FUTURE_SHIFT, true)).toBe(200);
    expect(await checkedIn()).toBe(1);
    expect(await set(CURRENT_SHIFT, true)).toBe(200);
  });
});
