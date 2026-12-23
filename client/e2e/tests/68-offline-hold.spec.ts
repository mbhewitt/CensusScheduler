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

// #746 variant b: a shared tablet with no connection is not signed out on the
// timer, and is as soon as the connection is back.
const WHO = makeTestVolunteer({
  playaName: "E2E Holdfast",
  shiftboardId: 9_007_480,
});

test.describe("idle sign-out with no connection (#746)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(WHO);
    await assignRole(WHO.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("held while offline, signed out on reconnect", async ({
    context,
    page,
  }) => {
    await page.clock.install();
    await signInAs(page, WHO);
    await context.setOffline(true);
    await page.clock.fastForward("06:00");
    await page.clock.runFor(1000);
    await expect(page).toHaveURL(/\/volunteers\//);
    await context.setOffline(false);
    await expect(page).toHaveURL(/\/sign-in/);
  });
});
