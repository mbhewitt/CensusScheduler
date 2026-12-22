import { expect, test, type APIRequestContext } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import { FUTURE_SHIFT } from "../fixtures/test-data";

// #254: changing the day of a date with shift times left them on the old one;
// now the day can't change while it has them.
const ADMIN = 1;
const DATE_ID = 9_000_590;

const patch = (request: APIRequestContext, date: string, name: string) =>
  request.patch(`/api/dates/${DATE_ID}`, {
    headers: { cookie: buildSessionCookieHeader(ADMIN) },
    data: JSON.stringify({ date, name }),
  });
const stored = async () => {
  const [[row]] = await getPool().query<RowDataPacket[]>(
    "SELECT CAST(date AS CHAR) AS date FROM op_dates WHERE date_id = ?",
    [DATE_ID]
  );
  return row;
};

test.describe("A date with shift times keeps its day (#254)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await db.execute(
      `INSERT INTO op_dates (date_id, date, datename, create_date, delete_date)
       VALUES (?, '2027-08-20', 'E2EHeld', 1, 0)`,
      [DATE_ID]
    );
    await insertFullShift(FUTURE_SHIFT);
    await db.execute(
      "UPDATE op_shift_times SET start_date_id = ? WHERE shift_times_id = ?",
      [DATE_ID, FUTURE_SHIFT.shiftTimesId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await getPool().execute("DELETE FROM op_dates WHERE date_id = ?", [
      DATE_ID,
    ]);
    await closePool();
  });

  test("renaming is fine, moving is refused until the times are gone", async ({
    request,
  }) => {
    expect((await patch(request, "2027-08-20", "E2ERenamed")).status()).toBe(
      200
    );
    const res = await patch(request, "2027-08-21", "E2ERenamed");
    expect(res.status()).toBe(409);
    expect((await stored()).date).toBe("2027-08-20");

    await getPool().execute(
      "UPDATE op_shift_times SET remove_shift_time = 1 WHERE shift_times_id = ?",
      [FUTURE_SHIFT.shiftTimesId]
    );
    expect((await patch(request, "2027-08-21", "E2ERenamed")).status()).toBe(
      200
    );
    expect((await patch(request, "Invalid Date", "E2ERenamed")).status()).toBe(
      400
    );
  });
});
