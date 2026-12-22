import { expect, test } from "@playwright/test";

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

// #446: a canceled shift counts for CSP (Mew 11/27) but not in the
// Attended / Absent / Remaining shift counts.
const ADMIN = 1;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_631,
  playaName: "E2E Canceled Count",
  worldName: "Canceled Count",
  email: "e2e-canceled-count@test.local",
  passcode: "4460",
});
// each on its own day, one signup each: [id offset, start, canceled]
const SHIFTS = [
  [9_000_632, "2099-01-01", 0], // live, ahead
  [9_000_633, "2099-01-02", 1], // canceled, ahead
  [9_000_634, "2020-01-01", 1], // canceled, over, not checked in
] as const;

test.describe("Canceled shifts and shift counts (#446)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    for (const [id, date, canceled] of SHIFTS) {
      await insertFullShift({
        ...FUTURE_SHIFT,
        shiftTimesId: id,
        timePositionId: id,
        startTime: `${date} 10:00`,
        endTime: `${date} 14:00`,
      });
      await insertVolunteerShift(volunteer.shiftboardId, id);
      await getPool().execute(
        "UPDATE op_shift_time_position SET sap_points = 3 WHERE time_position_id = ?",
        [id]
      );
      await getPool().execute(
        "UPDATE op_shift_times SET canceled = ? WHERE shift_times_id = ?",
        [canceled, id]
      );
    }
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("counts only shifts that are on; CSP counts all", async ({
    request,
  }) => {
    const res = await request.get("/api/volunteers", {
      headers: { cookie: buildSessionCookieHeader(ADMIN) },
    });
    expect(res.status()).toBe(200);
    const row = (await res.json()).find(
      (v: { shiftboardId: number }) =>
        v.shiftboardId === volunteer.shiftboardId
    );
    expect(row).toMatchObject({
      absentCount: 0,
      attendedCount: 0,
      csp: 9,
      remainingCount: 1,
    });
  });
});
