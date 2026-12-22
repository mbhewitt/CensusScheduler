import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";

// #481: CSV download of the shift list, super admins off playa only
const person = (shiftboardId: number, playaName: string) =>
  makeTestVolunteer({
    shiftboardId,
    playaName,
    worldName: playaName,
    email: `e2e-${shiftboardId}@test.local`,
    passcode: "4810",
  });
const admin = person(9_000_570, "E2E ExportAdmin");
const volunteer = person(9_000_571, "E2E ExportViewer");
// CI and the default local build are on-playa (NEXT_PUBLIC_PIN_ENABLED)
const isOnPlayaBuild = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";

// the table's Timeline filter goes by the event date, which the shared shift
// fixture does not set
const DATE_ID = 9481;
const dateTheShift = async () => {
  await getPool().query(
    "INSERT IGNORE INTO op_dates (date_id, date, datename) VALUES (?, DATE(?), 'E2E Export Day')",
    [DATE_ID, FUTURE_SHIFT.startTime]
  );
  await getPool().query(
    "UPDATE op_shift_times SET start_date_id = ? WHERE shift_times_id = ?",
    [DATE_ID, FUTURE_SHIFT.shiftTimesId]
  );
};

test.describe("shift list spreadsheet export (#481)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
    await dateTheShift();
    for (const v of [admin, volunteer]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await getPool().query("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
    await closePool();
  });

  // signed in the way a person is (the client keeps its own session state);
  // off playa the tablet provisioning that sign-in used is dropped again
  const openShifts = async (page: Page, who: typeof admin) => {
    await signInAs(page, who);
    if (!isOnPlayaBuild) {
      await page.context().clearCookies({ name: "census-device" });
      await page.evaluate(() => sessionStorage.clear());
    }
    await page.goto("/shifts");
    await expect(page.getByText(FUTURE_SHIFT.shiftName).first()).toBeVisible({
      timeout: 20_000,
    });
  };
  const tableView = (page: Page) =>
    page.getByRole("button", { name: "Table view" });

  test("a volunteer gets no table view", async ({ page }) => {
    await openShifts(page, volunteer);
    await expect(tableView(page)).toHaveCount(0);
  });

  test("on playa, not even a super admin does", async ({ page }) => {
    test.skip(!isOnPlayaBuild, "off-playa build");
    await openShifts(page, admin);
    await expect(tableView(page)).toHaveCount(0);
  });

  test("off playa, a super admin downloads what the table shows", async ({
    page,
  }) => {
    test.skip(isOnPlayaBuild, "needs NEXT_PUBLIC_PIN_ENABLED=false");
    await openShifts(page, admin);
    await tableView(page).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /download csv/i }).click(),
    ]);
    const csv = await readFile(await download.path(), "utf8");
    expect(download.suggestedFilename()).toMatch(/^census-shifts-.*\.csv$/);
    expect(csv).toContain('"Date","Time","CSP","Type","Filled / Total"');
    expect(csv).toContain(`"${FUTURE_SHIFT.shiftName}"`);
    expect(csv).not.toContain("[object Object]");
    await page.getByRole("button", { name: "Card view" }).click();
    await expect(tableView(page)).toBeVisible();
  });
});
