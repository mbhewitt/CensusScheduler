import { test, expect } from "@playwright/test";
import {
  insertVolunteer,
  insertFullShift,
  assignRole,
  closePool,
  cleanupAllTestData,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  IDS,
  ROLE_ADMIN_ID,
  ROLE_SUPER_ADMIN_ID,
  publishDrafts,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

test.describe("Admin Shift Categories", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    // Seed a shift so the list has a category to display AND the create
    // dialog's Department <Select> has an existing department to choose
    // (the field now picks from existing departments, not free text).
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("super admin should load categories page", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/categories");

    await expect(page.locator("table, [role='table']").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("super admin should create a new category", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/categories");

    // Wait for page to load
    await expect(
      page.getByRole("button", { name: /create shift category/i })
    ).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /create shift category/i }).click();

    // Wait for the dialog
    await expect(
      page.getByRole("heading", { name: "Create shift category" })
    ).toBeVisible();

    // Fill in category name
    await page
      .getByRole("dialog")
      .getByLabel("Name")
      .fill("E2E Test Category");

    // Department is an MUI Select (combobox) - click to open and select first
    // option. The field is a standardized required Select, so its accessible
    // name carries the required asterisk ("Department *"); match with a regex
    // like the sibling shift-type specs do.
    const departmentSelect = page
      .getByRole("dialog")
      .getByRole("combobox", { name: /Department/ });
    await departmentSelect.click();
    await page.getByRole("option").first().click();

    // Submit
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /create shift category/i })
      .click();

    // saved as a draft; published, it's in the list
    await expect(page.getByText(/saved as a draft/i)).toBeVisible({
      timeout: 5_000,
    });
    await publishDrafts(page);
    await page.reload();
    await expect(
      page.locator("td").filter({ hasText: "E2E Test Category" }).first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // #984: Delete was offered for a category in use, said it was saved, then
  // failed at publish
  test("delete is off while a shift type uses the category", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/shifts/categories");
    await page
      .getByRole("row")
      .filter({ hasText: FUTURE_SHIFT.categoryName })
      .getByRole("button")
      .click();
    await page
      .getByRole("menuitem", { name: "Delete shift category" })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("link", { name: FUTURE_SHIFT.shiftName })
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Delete shift category" })
    ).toBeDisabled();
  });

  // #984: the delete was saved as a draft and only refused at publish
  test("a delete of a category in use is not saved as a draft", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    const res = await page.request.post("/api/drafts", {
      data: {
        after: null,
        before: null,
        label: "E2E category delete",
        method: "DELETE",
        path: `/api/shifts/categories/${FUTURE_SHIFT.categoryId}`,
      },
    });
    expect(res.status()).toBe(409);
  });

  test("should display existing categories", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto("/shifts/categories");

    // Wait for the table to load and show data
    await expect(page.locator("table, [role='table']").first()).toBeVisible({
      timeout: 10_000,
    });

    // The pagination should show records exist
    await expect(page.getByText(/of \d+/)).toBeVisible({ timeout: 5_000 });
  });
});
