import { expect, test } from "@playwright/test";

import {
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

// UX-20: a refused permission reads as "no access", with a way on, not as
// "something went wrong on our end".
const VIEWER = makeTestVolunteer({ shiftboardId: 9_008_001 });
const OTHER = makeTestVolunteer({ shiftboardId: 9_008_002 });

test.describe("No access state", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VIEWER);
    await insertVolunteer(OTHER);
    // or a late redirect to the agreement page takes the test's page away
    await assignRole(VIEWER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  for (const path of [
    // refused by the API (the page itself only asks for a session)
    `/volunteers/${OTHER.shiftboardId}/info`,
    "/forms",
    // refused by the page gate
    "/volunteers",
  ]) {
    test(`${path} says no access and offers a way on`, async ({ page }) => {
      await signInAs(page, VIEWER);
      await page.goto(path);

      await expect(
        page.getByText("You don't have permission to view this page")
      ).toBeVisible();
      await expect(page.getByText(/something went wrong/i)).toHaveCount(0);
      await expect(
        page.getByRole("main").getByRole("link", { name: "Go to Home" })
      ).toBeVisible();
    });
  }
});
