import { expect, test } from "@playwright/test";

import {
  IDS,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";

// #815: signed in, Home is your own checklist page (nothing to edit on it);
// edits live in My profile; someone else's page says whose it is.
const volunteer = makeTestVolunteer({
  shiftboardId: IDS.updateVolunteer,
  playaName: "E2E Splitter",
  worldName: "Split Tester",
  email: "e2e-split@test.local",
  location: "",
});
const admin = makeTestVolunteer({
  shiftboardId: IDS.adminVolunteer,
  playaName: "E2E Split Admin",
  worldName: "Admin Tester",
  email: "e2e-split-admin@test.local",
});
const ownPage = new RegExp(`/volunteers/${volunteer.shiftboardId}/info$`);

test.describe("Home and Profile split (#815)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await insertVolunteer(admin);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(admin.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(admin.shiftboardId, 1); // SuperAdmin
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("the server redirects / only for a real session", async ({ page }) => {
    expect((await page.request.get("/", { maxRedirects: 0 })).status()).toBe(
      200
    );
    await page.context().addCookies([
      {
        name: "census-session",
        value: "forged.cookie",
        url: "http://localhost:3000",
      },
    ]);
    expect((await page.request.get("/", { maxRedirects: 0 })).status()).toBe(
      200
    );
    await page.context().clearCookies();

    await signInAs(page, volunteer);
    const response = await page.request.get("/", { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toMatch(ownPage);
  });

  test("Home shows your plans; editing happens in My profile", async ({
    page,
  }) => {
    await signInAs(page, volunteer);
    await page.goto("/");
    await expect(page).toHaveURL(ownPage);
    await expect(
      page.getByRole("heading", { name: /Pre-playa Checklist/ })
    ).toBeVisible();
    await expect(page.getByPlaceholder(/camp at/i)).toHaveCount(0);

    await page.getByRole("button", { name: "Add my plans" }).click();
    const dialog = page.getByRole("dialog");
    const field = dialog.getByPlaceholder(/camp at/i);
    await expect(field).toBeInViewport();
    await field.fill("E2E Camp at 7:00 & G");
    await field.blur();
    await expect(page.getByText(/camping location.*updated/i)).toBeVisible();
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(ownPage);
    // the checklist item is done without a reload
    await expect(
      page.getByRole("button", { name: "Add my plans" })
    ).toHaveCount(0);

    // the pop-up is view first
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "My profile" }).click();
    await expect(dialog.getByText("E2E Camp at 7:00 & G")).toBeVisible();
    await expect(dialog.getByPlaceholder(/camp at/i)).toHaveCount(0);
    await dialog.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(dialog.getByPlaceholder(/camp at/i)).toHaveValue(
      "E2E Camp at 7:00 & G"
    );
  });

  test("the passcode button fits a small phone", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await signInAs(page, volunteer);
    await page.goto("/#profile");
    const button = page
      .getByRole("dialog")
      .getByRole("button", { name: "Update passcode" });
    await button.scrollIntoViewIfNeeded();
    const box = (await button.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  });

  test("the public page stays reachable as About Census", async ({ page }) => {
    await signInAs(page, volunteer);
    await page.goto("/training");
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: "About Census" })
      .click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(
      page.getByRole("link", { name: /view your account/ })
    ).toBeVisible();
  });

  test("an admin always sees whose page it is", async ({ page }) => {
    await signInAs(page, admin);
    await page.goto(`/volunteers/${volunteer.shiftboardId}/info`);
    await expect(
      page.getByRole("heading", { name: "E2E Splitter’s profile" })
    ).toBeVisible();
    // admins helping someone keep the fields on the page
    await expect(page.getByPlaceholder(/camp at/i)).toHaveCount(1);
    const banner = page
      .getByRole("alert")
      .filter({ hasText: "Viewing E2E Splitter" });
    await page.mouse.wheel(0, 3000);
    await expect(banner).toBeInViewport();

    await banner
      .getByRole("link", { name: /Back to Volunteers list/ })
      .click();
    await page.getByRole("link", { name: "E2E Splitter", exact: true }).click();
    await expect(page).toHaveURL(ownPage);
  });
});
