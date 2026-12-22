import { test, expect } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import dayjs from "dayjs";

import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";

// #839 (Mew roadmap item 1): lifetime stats = permanent record + this
// season's past checked-in shifts; canceled / not checked in never count.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_710,
  playaName: "E2E Lifetimer",
  worldName: "Life Timer",
  email: "e2e-lifetimer@test.local",
  passcode: "7100",
});
const other = makeTestVolunteer({
  shiftboardId: 9_000_711,
  playaName: "E2E Nosy",
  worldName: "No Sy",
  email: "e2e-nosy@test.local",
  passcode: "7110",
});
// two days back: the API counts days before today in Pacific time, and the
// runner's UTC "yesterday" is Pacific "today" every evening from 4pm
const yesterday = dayjs().subtract(2, "day").format("YYYY-MM-DD");
const PAST_SHIFT = {
  ...FUTURE_SHIFT,
  shiftTimesId: 9_000_712,
  timePositionId: 9_000_713,
  startTime: `${yesterday} 10:00`,
  endTime: `${yesterday} 14:00`,
};
const history = [
  // year, department, csp, checked_in, canceled
  [2014, "Sampling", 4, 1, 0],
  [2014, "Special", 0, 1, 0], // placeholder: a year, not a shift
  [2016, "OutReach", 3, 1, 0],
  [2016, "SetupStrike", 6, 0, 0], // not checked in
  [2016, "DataEntry", 2, 1, 1], // canceled
];

test.describe("lifetime stats (#839)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await db.execute("DELETE FROM op_shift_history WHERE shiftboard_id = ?", [
      volunteer.shiftboardId,
    ]);
    for (const [i, [year, dept, csp, inn, canceled]] of history.entries()) {
      await db.execute(
        `INSERT INTO op_shift_history (source, source_id, burn_year, shiftboard_id, date, start_time, shift_name, shift_key, department, csp, checked_in, canceled)
         VALUES ('app', ?, ?, ?, ?, ?, 'E2E', ?, ?, ?, ?, ?)`,
        [
          9_000_720 + i,
          year,
          volunteer.shiftboardId,
          `${year}-08-28`,
          `${year}-08-28 09:00`,
          `E2E|${i}`,
          dept,
          csp,
          inn,
          canceled,
        ]
      );
    }
    await insertVolunteer(volunteer);
    await insertVolunteer(other);
    await insertFullShift(PAST_SHIFT);
    await db.execute(
      "UPDATE op_shift_time_position SET sap_points = 3 WHERE time_position_id = ?",
      [PAST_SHIFT.timePositionId]
    );
    await insertVolunteerShift(
      volunteer.shiftboardId,
      PAST_SHIFT.timePositionId,
      1
    );
  });

  test.afterAll(async () => {
    await getPool().execute(
      "DELETE FROM op_shift_history WHERE shiftboard_id = ?",
      [volunteer.shiftboardId]
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("history + this season's checked-in past shift", async ({ request }) => {
    const url = `/api/volunteers/${volunteer.shiftboardId}/stats`;
    const res = await request.get(url, {
      headers: { cookie: buildSessionCookieHeader(volunteer.shiftboardId) },
    });
    expect(res.status()).toBe(200);
    const stats = await res.json();
    // the live shift's burn year is newer than anything in the record
    expect(stats).toMatchObject({
      firstYear: 2014,
      outreach: 1,
      sampling: 1,
      dataEntry: 0,
      setupStrike: 0,
    });
    expect(stats.years).toBe(3); // 2014, 2016, this season
    expect(stats.shifts).toBe(3); // 2014 sampling, 2016 outreach, live (CSP > 0)

    const nosy = await request.get(url, {
      headers: { cookie: buildSessionCookieHeader(other.shiftboardId) },
    });
    expect(nosy.status()).toBe(403);
  });
});
