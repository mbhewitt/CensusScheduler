import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  deleteFullShift,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";

// #652: a SAP dated on or after the first credit-earning shift is flagged on
// the SAP page and can be exported.
test.describe("SAP dated on or after the first shift", () => {
  const late = SHIFT_VOLUNTEER;
  const inTime = ADMIN_VOLUNTEER;
  const sap = async (shiftboardId: number, dateId: number) =>
    getPool().query(
      `INSERT INTO op_saps
         (filename, shiftboard_id, date_id, sap_date, burn_year, status, ticket_id)
       SELECT 'e2e-sap.pdf', ?, date_id, date, 2026, 'assigned', ?
       FROM op_dates WHERE date_id = ?`,
      [shiftboardId, `E2E652-${shiftboardId}`, dateId]
    );
  const cleanup = async () => {
    await getPool().query(
      "DELETE FROM op_saps WHERE ticket_id LIKE 'E2E652-%'"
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
    for (const v of [late, inTime]) {
      await insertVolunteer(v);
      await insertVolunteerShift(v.shiftboardId, FUTURE_SHIFT.timePositionId);
    }
    await sap(late.shiftboardId, 9); // the day of the shift
    await sap(inTime.shiftboardId, 8); // the day before
  });

  test.afterAll(async () => {
    await cleanup();
    await closePool();
  });

  test("the late pass is flagged and exported; the other is not", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/saps");
    const row = (name: string) =>
      page.getByRole("row").filter({ hasText: name }).first();

    await expect(row(late.playaName)).toContainText("Not before first shift");
    await expect(row(inTime.playaName)).toBeVisible();
    await expect(row(inTime.playaName)).not.toContainText(
      "Not before first shift"
    );
    await expect(
      page.getByRole("alert").filter({ hasText: "dated on or after" })
    ).toContainText("1 pass is dated");

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download CSV" }).click();
    const csv = await readFile(await (await download).path(), "utf8");
    expect(csv).toContain(`"${late.playaName}"`);
    expect(csv).toContain('"2026-08-27","2026-08-27","assigned"');
    expect(csv).not.toContain(inTime.playaName);
  });
});
