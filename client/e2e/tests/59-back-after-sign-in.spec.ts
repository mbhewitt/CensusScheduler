import { test, expect } from "@playwright/test";

import {
  assignRole,
  closePool,
  cleanupAllTestData,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieValue } from "../helpers/session";
import {
  IDS,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  makeTestVolunteer,
} from "../fixtures/test-data";

// #478: after signing in through Burner Profile, the first "back" tap must not
// leave the app. about:blank stands in for the login page.
const volunteer = makeTestVolunteer({
  shiftboardId: IDS.volunteer1,
  playaName: "E2E Back",
  passcode: "1234",
});

test.beforeAll(async () => {
  await cleanupAllTestData();
  await insertVolunteer(volunteer);
  // unsigned volunteers are sent to the standards page instead
  await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
});

test.afterAll(async () => {
  await cleanupAllTestData();
  await closePool();
});

test("the first back after sign-in stays in the app, the second leaves", async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: "census-session",
      url: "http://localhost:3000",
      value: buildSessionCookieValue(volunteer.shiftboardId),
    },
  ]);
  const account = encodeURIComponent(
    JSON.stringify({
      playaName: volunteer.playaName,
      roleList: [{ id: ROLE_BEHAVIORAL_STANDARDS_ID, name: "Signed" }],
      shiftboardId: volunteer.shiftboardId,
      worldName: volunteer.worldName,
    })
  );
  const info = `/volunteers/${volunteer.shiftboardId}/info`;

  await page.goto("about:blank");
  await page.goto(`/auth/complete?data=${account}`);
  await page.waitForURL(`**${info}`);
  // any tap on the page
  await page.getByText("Census Volunteer Pre-playa Checklist").click();

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(info));
  await expect(
    page.getByText("Census Volunteer Pre-playa Checklist")
  ).toBeVisible();

  // not a trap
  await page.goBack();
  await expect(page).toHaveURL("about:blank");
});
