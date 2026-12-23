import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteFullShift,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";

const ROLE_STAFF_ID = 2000006;

// #514: a Staff member's SAP date never comes from their first shift, and the
// SAP page says "not earning" instead of listing what such a person is missing.
test.describe("SAP page: Staff and wording", () => {
  const staff = SHIFT_VOLUNTEER;
  const other = ADMIN_VOLUNTEER;
  const cleanup = async () => {
    await getPool().query(
      "DELETE FROM op_saps WHERE ticket_id LIKE 'E2E514-%'"
    );
    await deleteFullShift(FUTURE_SHIFT);
    await cleanupAllTestData();
  };

  test.beforeAll(async () => {
    await cleanup();
    await insertFullShift(FUTURE_SHIFT);
    // PreThur (date_id 9), worth 4 shift points
    await getPool().query(
      "UPDATE op_shift_times SET start_date_id = 9 WHERE shift_times_id = ?",
      [FUTURE_SHIFT.shiftTimesId]
    );
    await getPool().query(
      `UPDATE op_shift_time_position SET sap_points = 4
       WHERE time_position_id = ?`,
      [FUTURE_SHIFT.timePositionId]
    );
    for (const v of [staff, other]) {
      await insertVolunteer(v);
      await insertVolunteerShift(v.shiftboardId, FUTURE_SHIFT.timePositionId);
    }
    await assignRole(staff.shiftboardId, ROLE_STAFF_ID);
    // two free passes dated the day before the shift
    for (const n of [1, 2]) {
      await getPool().query(
        `INSERT INTO op_saps
           (filename, date_id, sap_date, burn_year, status, ticket_id)
         VALUES ('e2e-sap.pdf', 8, '2026-08-26', 2026, 'available', ?)`,
        [`E2E514-${n}`]
      );
    }
  });

  test.afterAll(async () => {
    await cleanup();
    await closePool();
  });

  test("no Auto date for Staff; a chosen date still assigns", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    const assign = (shiftboardId: number, date: string) =>
      page.request.post("/api/saps/assign", {
        data: JSON.stringify({ shiftboardId, date }),
      });

    await page.goto("/saps");
    const row = page
      .getByRole("row")
      .filter({ hasText: staff.playaName })
      .first();
    await expect(row).toContainText("Not earning a SAP");
    await row.getByRole("checkbox").click();
    await expect(
      page.getByText("Staff arrival dates come from their credential.", {
        exact: false,
      })
    ).toBeVisible();
    await expect(row.getByRole("checkbox")).not.toBeChecked();

    expect((await assign(staff.shiftboardId, "auto")).status()).toBe(409);
    expect((await assign(other.shiftboardId, "auto")).status()).toBe(200);
    expect((await assign(staff.shiftboardId, "2026-08-26")).status()).toBe(200);
  });
});
