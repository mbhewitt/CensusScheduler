import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  fillVolunteerAutocomplete,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import { provisionTabletDevice } from "../helpers/device";

// #600: a link ending ?add=1 opens the Add dialog, through sign-in if needed.
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_801,
  playaName: "E2E Linked",
  worldName: "Link Tester",
  email: "e2e-add-link@test.local",
  passcode: "8080",
});
const shiftPath = `/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`;

test.describe("add a shift from an email link (#600)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
    await assignRole(VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out: sign in, then the Add dialog is open", async ({ page }) => {
    await provisionTabletDevice(page.context());
    await page.goto(`${shiftPath}?add=1`);
    await page.waitForURL(/\/sign-in\?returnTo=.*add%3D1/);
    await fillVolunteerAutocomplete(page, VOLUNTEER.playaName);
    await page.locator('input[name="passcode"]').fill(VOLUNTEER.passcode);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("dialog")).toContainText("Add this shift", {
      timeout: 20_000,
    });
    await expect(page).toHaveURL(new RegExp(`${shiftPath}$`));
  });

  test("already on the shift: the page, no dialog", async ({ page }) => {
    await insertVolunteerShift(
      VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
    await signInAs(page, VOLUNTEER);
    await page.goto(`${shiftPath}?add=1`);
    await expect(page).toHaveURL(new RegExp(`${shiftPath}$`), {
      timeout: 20_000,
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
