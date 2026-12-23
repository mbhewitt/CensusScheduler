import { test, expect, request } from "@playwright/test";
import dayjs from "dayjs";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";

// #1068 item 3. Mew 2026-11-27 (#741, #839): a canceled shift's CSP still
// counts toward requirements; the shift itself never counts as a shift.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_900,
  playaName: "E2E Rainedout",
  worldName: "Rain Edout",
  email: "e2e-rainedout@test.local",
  passcode: "9000",
});
const day = (n: number) => dayjs().add(n, "day").format("YYYY-MM-DD");

// when (days from today), checked in, canceled, removed
const signups = [
  { at: -3, checkedIn: 1, canceled: 0, removed: 0 }, // attended
  { at: -3, checkedIn: 0, canceled: 0, removed: 0 }, // absent
  { at: 3, checkedIn: 0, canceled: 0, removed: 0 }, // remaining
  { at: -3, checkedIn: 1, canceled: 1, removed: 0 },
  { at: -3, checkedIn: 0, canceled: 1, removed: 0 },
  { at: 3, checkedIn: 0, canceled: 1, removed: 0 },
  { at: -3, checkedIn: 0, canceled: 0, removed: 1 }, // shift deleted
];

test.describe("canceled shifts in counts (#1068)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    for (const [i, s] of signups.entries()) {
      const shift = {
        ...FUTURE_SHIFT,
        shiftTimesId: 9_000_901 + i,
        timePositionId: 9_000_911 + i,
        startTime: `${day(s.at)} 10:00`,
        endTime: `${day(s.at)} 14:00`,
      };
      await insertFullShift(shift);
      const db = getPool();
      await db.execute(
        "UPDATE op_shift_times SET canceled = ?, remove_shift_time = ? WHERE shift_times_id = ?",
        [s.canceled, s.removed, shift.shiftTimesId]
      );
      await db.execute(
        "UPDATE op_shift_time_position SET sap_points = 3 WHERE time_position_id = ?",
        [shift.timePositionId]
      );
      await insertVolunteerShift(
        volunteer.shiftboardId,
        shift.timePositionId,
        s.checkedIn
      );
    }
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("counted as CSP, not as attended, absent or remaining", async () => {
    const admin = await request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: { Cookie: buildSessionCookieHeader(1) },
    });
    const list = await (await admin.get("/api/volunteers")).json();
    const id = volunteer.shiftboardId;
    const info = await (await admin.get(`/api/volunteers/${id}/info`)).json();
    await admin.dispose();

    const row = list.find(
      (v: { shiftboardId: number }) => v.shiftboardId === id
    );
    expect(row).toMatchObject({
      attendedCount: 1,
      absentCount: 1,
      remainingCount: 1,
      csp: 21,
    });
    // the info page's points are the same sum
    expect(info.sapStatus.totalCsp).toBe(21);
  });
});
