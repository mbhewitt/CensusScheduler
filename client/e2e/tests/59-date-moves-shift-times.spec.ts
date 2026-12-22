import { expect, test, type APIRequestContext } from "@playwright/test";
import dayjs from "dayjs";
import type { RowDataPacket } from "mysql2";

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

// #254: changing a date on /dates left its shift times on the old day.
const ADMIN = 1;
const DATE_ID = 9_000_590;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_591,
  playaName: "E2E Date Mover",
  worldName: "Date Mover",
  email: "e2e-date-mover@test.local",
  passcode: "5900",
});

const setDate = (request: APIRequestContext, date: string) =>
  request.patch(`/api/dates/${DATE_ID}`, {
    headers: { cookie: buildSessionCookieHeader(ADMIN) },
    data: JSON.stringify({ date, name: "E2EMove" }),
  });
const time = async () => {
  const [[row]] = await getPool().query<RowDataPacket[]>(
    "SELECT start_time, end_time, end_date_id, rescheduled_at FROM op_shift_times WHERE shift_times_id = ?",
    [FUTURE_SHIFT.shiftTimesId]
  );
  return row;
};
const queued = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT category FROM op_email_queue WHERE `to` = ?",
    [volunteer.email]
  );
  return rows.map((r) => r.category);
};
const day = (n: number) => dayjs().add(n, "day").format("YYYY-MM-DD");

// start the shift (and its date row) on `date`, signed up, nothing queued
const putShiftOn = async (date: string) => {
  const db = getPool();
  await db.execute("UPDATE op_dates SET date = ? WHERE date_id = ?", [
    date,
    DATE_ID,
  ]);
  await db.execute(
    `UPDATE op_shift_times SET start_date_id = ?, end_date_id = ?, start_time = ?, end_time = ?, rescheduled_at = NULL
     WHERE shift_times_id = ?`,
    [
      DATE_ID,
      DATE_ID,
      `${date} 10:00`,
      `${date} 14:00`,
      FUTURE_SHIFT.shiftTimesId,
    ]
  );
  await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
    volunteer.email,
  ]);
};

test.describe("A date's new day moves its shift times (#254)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await db.execute(
      `INSERT INTO op_dates (date_id, date, datename, create_date, delete_date)
       VALUES (?, ?, 'E2EMove', 1, 0)`,
      [DATE_ID, day(30)]
    );
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteer(volunteer);
    await insertVolunteerShift(
      volunteer.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    const db = getPool();
    await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
      volunteer.email,
    ]);
    await cleanupAllTestData();
    await db.execute("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
    await closePool();
  });

  test("an upcoming shift moves and its people are told", async ({
    request,
  }) => {
    await putShiftOn(day(30));
    expect((await setDate(request, day(31))).status()).toBe(200);
    expect(await time()).toMatchObject({
      start_time: `${day(31)} 10:00`,
      end_time: `${day(31)} 14:00`,
    });
    expect((await time()).rescheduled_at).not.toBeNull();
    expect(await queued()).toEqual(["shift-rescheduled"]);
  });

  test("a shift already worked moves without an email", async ({ request }) => {
    // e.g. rolling last year's date over to the next event
    await putShiftOn(day(-300));
    expect((await setDate(request, day(60))).status()).toBe(200);
    expect((await time()).start_time).toBe(`${day(60)} 10:00`);
    expect((await time()).rescheduled_at).toBeNull();
    expect(await queued()).toEqual([]);
  });

  test("past midnight keeps its length; only ending that day stays put", async ({
    request,
  }) => {
    const db = getPool();
    await putShiftOn(day(30));
    await db.execute(
      "UPDATE op_shift_times SET end_time = ?, end_date_id = NULL WHERE shift_times_id = ?",
      [`${day(31)} 02:00`, FUTURE_SHIFT.shiftTimesId]
    );
    expect((await setDate(request, day(45))).status()).toBe(200);
    expect(await time()).toMatchObject({
      start_time: `${day(45)} 10:00`,
      end_time: `${day(46)} 02:00`,
    });

    // started the day before and ends on this one
    await db.execute(
      "UPDATE op_shift_times SET start_date_id = NULL, start_time = ?, end_time = ?, end_date_id = ? WHERE shift_times_id = ?",
      [
        `${day(44)} 22:00`,
        `${day(45)} 02:00`,
        DATE_ID,
        FUTURE_SHIFT.shiftTimesId,
      ]
    );
    expect((await setDate(request, day(47))).status()).toBe(200);
    expect(await time()).toMatchObject({
      start_time: `${day(44)} 22:00`,
      end_time: `${day(45)} 02:00`,
      end_date_id: null,
    });
  });

  test("a date that isn't one is refused", async ({ request }) => {
    expect((await setDate(request, "Invalid Date")).status()).toBe(400);
  });
});
