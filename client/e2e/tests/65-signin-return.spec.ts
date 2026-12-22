import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";

// Sign-in only returns to pages on this site (utils/safeReturnTo.ts).
const volunteer = makeTestVolunteer({
  passcode: "6501",
  playaName: "E2E Return Path",
  shiftboardId: 9_065_001,
});

test.describe("sign-in return path", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a value that leaves the site lands on your own page", async ({
    baseURL,
    page,
  }) => {
    const own = `${baseURL}/volunteers/${volunteer.shiftboardId}/info`;
    await provisionTabletDevice(page.context());
    const bad = `/sign-in?returnTo=${encodeURIComponent("//other.invalid/x")}`;
    await page.goto(bad);
    await page
      .getByRole("combobox", { name: "Volunteer" })
      .fill(volunteer.playaName);
    await page.getByRole("option", { name: volunteer.playaName }).click();
    await page.locator('input[name="passcode"]').fill(volunteer.passcode);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(own);

    // already signed in, opening such a link
    await page.goto(bad);
    await expect(page).toHaveURL(own);
  });
});
