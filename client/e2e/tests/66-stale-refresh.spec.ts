import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_ADMIN_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";

// #1118: a failed background refresh keeps what is on screen
const NOTE = "Could not refresh. This is what last loaded.";

// coming back to the tab makes the page read again (at most once in 5 s)
const refocusUntil = (page: Page, check: () => Promise<void>) =>
  expect(async () => {
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await check();
  }).toPass({ timeout: 30_000 });

const noteShows = (page: Page, count: number) =>
  refocusUntil(page, () =>
    expect(page.getByText(NOTE)).toHaveCount(count, { timeout: 1_000 })
  );

test.describe("failed refresh (#1118)", () => {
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

  test("a list page keeps its rows", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/dates");
    const row = page.getByRole("row").nth(1);
    await expect(row).toBeVisible({ timeout: 15_000 });

    await page.route("**/api/dates", (route) => route.abort());
    await noteShows(page, 1);
    await expect(row).toBeVisible();

    // the note goes once a refresh works again
    await page.unroute("**/api/dates");
    await noteShows(page, 0);
    await expect(row).toBeVisible();
  });

  test("a detail page keeps its content", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/roles/${ROLE_ADMIN_ID}/volunteers`);
    const member = page.getByText(ADMIN_VOLUNTEER.worldName);
    await expect(member).toBeVisible({ timeout: 15_000 });

    await page.route("**/api/roles/*/volunteers", (route) => route.abort());
    await noteShows(page, 1);
    await expect(member).toBeVisible();
  });

  test("an open pop-up keeps its content", async ({ page }) => {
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
    const used = page
      .getByRole("dialog")
      .getByRole("link", { name: FUTURE_SHIFT.shiftName });
    await expect(used).toBeVisible({ timeout: 15_000 });

    await page.route("**/api/shifts/categories/*/types", (route) =>
      route.abort()
    );
    await noteShows(page, 1);
    await expect(used).toBeVisible();
  });
});
