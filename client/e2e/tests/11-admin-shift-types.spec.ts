import { test, expect } from "@playwright/test";
import dayjs from "dayjs";
import {
  insertVolunteer,
  insertFullShift,
  assignRole,
  closePool,
  cleanupAllTestData,
  getPool,
} from "../helpers/db";
import {
  IDS,
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_ADMIN_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

test.describe("Admin Shift Types", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("super admin should load shift types page", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/types");

    await expect(page.locator("table, [role='table']").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("should display existing shift types", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/types");

    await expect(
      page.getByText("E2E Future Shift").first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // #983: every time in the list read "Invalid Date"
  test("the delete dialog lists each time by its date", async ({ page }) => {
    const db = getPool();
    const [dates] = await db.query(
      `SELECT date_id, date FROM op_dates WHERE delete_date=false
       ORDER BY date LIMIT 1`
    );
    const [day] = dates as { date: string; date_id: number }[];
    await db.query(
      `UPDATE op_shift_times
       SET start_date_id=?, start_time_text='10:00', end_time_text='14:00'
       WHERE shift_times_id=?`,
      [day.date_id, FUTURE_SHIFT.shiftTimesId]
    );
    await signInAsBuiltinAdmin(page);
    await page.goto("/shifts/types");
    await page
      .getByRole("row")
      .filter({ hasText: FUTURE_SHIFT.shiftName })
      .getByRole("button")
      .click();
    await page.getByRole("menuitem", { name: "Delete shift type" }).click();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByText(`${dayjs(day.date).format("MMM DD")}, 10:00 - 14:00`)
    ).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: "this type" })
    ).toHaveAttribute(
      "href",
      `/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`
    );
  });

  // #983: a shift on a day with no op_dates row was headed "Invalid Date"
  test("a shift outside the event dates still shows its date", async ({
    page,
  }) => {
    await getPool().query(
      `UPDATE op_shift_times SET start_date_id=NULL WHERE shift_times_id=?`,
      [FUTURE_SHIFT.shiftTimesId]
    );
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);

    await expect(
      page
        .getByRole("heading", { level: 2 })
        .filter({ hasText: dayjs(FUTURE_SHIFT.startTime).format("MMM DD") })
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText("Invalid Date")).toHaveCount(0);
  });

  // #983: a half-typed time was added and listed as "Invalid Date"
  test("a half-typed time cannot be added", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);
    await page.getByRole("button", { name: "Add time" }).click();

    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("group", { name: "Start time" })
      .getByRole("spinbutton", { name: "Hours" })
      .click();
    await page.keyboard.type("10");
    await dialog.getByRole("button", { name: "Add time" }).click();

    await expect(dialog.getByText("Start time is required")).toBeVisible();
  });

  test("super admin should navigate to create shift type", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/types");

    await page.getByRole("button", { name: /create/i }).click();

    await page.waitForURL(/\/shifts\/types\/create/, { timeout: 10_000 });
  });

  test("super admin should navigate to update shift type", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/types");

    // Find the row with our test shift type
    const row = page
      .getByRole("row")
      .filter({ hasText: "E2E Future Shift" });
    await expect(row.first()).toBeVisible({ timeout: 10_000 });

    // Click the MoreMenu (actions) button in the row
    const menuButton = row.getByRole("button").last();
    await menuButton.click();

    // Click "Update shift type" in the menu
    await page.getByRole("menuitem", { name: /update shift type/i }).click();

    // Should navigate to update page
    await page.waitForURL(/\/shifts\/types\/update\/\d+/, {
      timeout: 10_000,
    });
  });
});
