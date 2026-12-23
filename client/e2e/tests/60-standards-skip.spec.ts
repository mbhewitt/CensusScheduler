import { expect, type Page, test } from "@playwright/test";

import {
  fillVolunteerAutocomplete,
  makeTestVolunteer,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";

// #267 "Skip for now" exists off-playa only; on playa the agreement is
// required at first sign-in (#647).
const volunteer = makeTestVolunteer({
  passcode: "6001",
  playaName: "E2E Standards Later",
  shiftboardId: 9_060_001,
});

const isOnPlayaBuild = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";

// An unsigned volunteer on a tablet is sent straight to the agreement.
const signInToStandards = async (page: Page) => {
  await provisionTabletDevice(page.context());
  await page.goto("/sign-in");
  await fillVolunteerAutocomplete(page, volunteer.playaName);
  await page.locator('input[name="passcode"]').fill(volunteer.passcode);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/behavioral-standards/);
  await expect(
    page.getByRole("button", { name: "Sign agreement" })
  ).toBeVisible({ timeout: 20_000 });
};

test.describe("behavioral standards: skip for now (#267)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("cannot be skipped on a playa tablet", async ({ page }) => {
    await signInToStandards(page);
    await expect(page.getByText("Skip for now")).toHaveCount(0);
  });

  test("off-playa, skipping leaves it on the checklist", async ({ page }) => {
    test.skip(isOnPlayaBuild, "needs the off-playa build");
    await signInToStandards(page);
    // Same signed-in browser, no longer a tablet.
    await page.context().clearCookies({ name: "census-device" });
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();

    await page.getByRole("link", { name: "Skip for now" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/volunteers/${volunteer.shiftboardId}/info`)
    );
    await expect(
      page.getByText("Review and sign the Behavioral Standards Agreement")
    ).not.toHaveCount(0);
  });
});
