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

// #648: the offline tablets don't ask for a Burner Profile review. This build
// is the on-playa one.
const volunteer = makeTestVolunteer({
  passcode: "5901",
  playaName: "E2E Playa Checklist",
  shiftboardId: 9_059_001,
});

test.describe("on-playa checklist (#648)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("has no Burner Profile step", async ({ page }) => {
    await signInAs(page, volunteer);
    await page.goto(`/volunteers/${volunteer.shiftboardId}/info`);
    // the checklist has loaded; this step is done, so it sits (mounted but
    // hidden) under "completed items", and the count below covers that list too
    await expect(
      page.getByText("Record your passcode for on-playa access")
    ).toBeAttached({ timeout: 20_000 });
    await expect(
      page.getByText("Review and update your Burner Profile")
    ).toHaveCount(0);
  });
});
