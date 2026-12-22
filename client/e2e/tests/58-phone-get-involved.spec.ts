import { test, expect } from "@playwright/test";

import {
  assignRole,
  closePool,
  cleanupAllTestData,
  insertVolunteer,
} from "../helpers/db";
import {
  IDS,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  makeTestVolunteer,
  signInAs,
} from "../fixtures/test-data";

// #478 item 4: the "Get more involved" box stacks under the whole checklist on a
// phone; a button at the top of the page takes you to it.
const volunteer = makeTestVolunteer({
  shiftboardId: IDS.volunteer1,
  playaName: "E2E Involved",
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

test("a phone can reach Get more involved from the top of the page", async ({
  page,
}) => {
  await signInAs(page, volunteer);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/volunteers/${volunteer.shiftboardId}/info`);

  const jump = page.getByRole("button", {
    exact: true,
    name: "Get more involved with Census",
  });
  await expect(jump).toBeInViewport();
  await jump.click();
  await expect(
    page.getByRole("heading", { name: "Get more involved with Census" })
  ).toBeInViewport();

  // side by side on a laptop: no button needed
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(jump).toBeHidden();
});
