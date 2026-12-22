// #578: filled and total places per position for every shift, on one page and
// as CSV. Admin only.

import { expect, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
  assignRole,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";

const DATE_ID = 9_000_880;
const SECOND = {
  ...FUTURE_SHIFT,
  positionName: "E2E Second Position",
  positionTypeId: 9_000_881,
  timePositionId: 9_000_882,
  slots: 2,
};

const get = (
  request: import("@playwright/test").APIRequestContext,
  id?: number,
  query = ""
) =>
  request.get(`/api/staffing${query}`, {
    headers: id ? { cookie: buildSessionCookieHeader(id) } : {},
  });

test.describe("staffing grid (#578)", () => {
  test.beforeAll(async () => {
    const db = getPool();
    await cleanupAllTestData();
    await db.execute("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    // signed the behavioral standards, or every page redirects there
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, 1_000_012);
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(SECOND);
    await db.execute(
      "INSERT INTO op_dates (date_id, date, datename) VALUES (?, '2031-08-30', 'E2E Sat')",
      [DATE_ID]
    );
    await db.execute(
      "UPDATE op_shift_times SET start_date_id = ? WHERE shift_times_id = ?",
      [DATE_ID, FUTURE_SHIFT.shiftTimesId]
    );
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await getPool().execute("DELETE FROM op_dates WHERE date_id = ?", [
      DATE_ID,
    ]);
    await closePool();
  });

  test("only admins", async ({ request }) => {
    expect((await get(request)).status()).toBe(401);
    expect((await get(request, SHIFT_VOLUNTEER.shiftboardId)).status()).toBe(
      403
    );
    expect(
      (
        await get(request, SHIFT_VOLUNTEER.shiftboardId, "?format=csv")
      ).status()
    ).toBe(403);
  });

  test("counts filled places per position", async ({ request }) => {
    const shifts = await (
      await get(request, ADMIN_VOLUNTEER.shiftboardId)
    ).json();
    const shift = shifts.find(
      (s: { timeId: number }) => s.timeId === FUTURE_SHIFT.shiftTimesId
    );
    expect(shift.positions).toEqual(
      expect.arrayContaining([
        {
          filled: 1,
          name: FUTURE_SHIFT.positionName,
          slots: FUTURE_SHIFT.slots,
        },
        { filled: 0, name: SECOND.positionName, slots: 2 },
      ])
    );

    const csv = await get(
      request,
      ADMIN_VOLUNTEER.shiftboardId,
      "?format=csv"
    );
    expect(csv.headers()["content-type"]).toContain("text/csv");
    const text = await csv.text();
    expect(text).toContain(
      `"2031-08-30","E2E Sat","10:00 - 14:00","${FUTURE_SHIFT.shiftName}","${FUTURE_SHIFT.positionName}","1","${FUTURE_SHIFT.slots}"`
    );
  });

  test("the page shows one grid per shift type", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/staffing");
    const grid = page.getByRole("table", { name: FUTURE_SHIFT.shiftName });
    await expect(
      grid.getByRole("columnheader", { name: SECOND.positionName })
    ).toBeVisible();
    await expect(
      grid.getByRole("cell", { name: `1/${FUTURE_SHIFT.slots}` })
    ).toBeVisible();
    await expect(grid.getByRole("cell", { name: "0/2" })).toBeVisible();
  });
});
