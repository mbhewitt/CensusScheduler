import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";

// #1068 item 8: the members list hid "Remove volunteer" for volunteer number 1,
// by comparing a volunteer number with the Admin role's number.
const ROLE_ID = 9_001_068;
const BUILT_IN_ADMIN_VOLUNTEER_ID = 1;

test.describe("role members (#1068)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertRole(ROLE_ID, "E2E Members Role");
    await assignRole(BUILT_IN_ADMIN_VOLUNTEER_ID, ROLE_ID);
  });

  test.afterAll(async () => {
    // also removes the role from volunteer 1 (by role id)
    await cleanupAllTestData();
    await closePool();
  });

  test("volunteer number 1 can be removed like anyone else", async ({
    page,
  }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/roles/${ROLE_ID}/volunteers`);
    // the built-in account: playa name and world name are both "Admin"
    await page
      .getByRole("row", { name: "Admin Admin" })
      .getByRole("button")
      .click();
    await expect(
      page.getByRole("menuitem", { name: "Remove volunteer" })
    ).toBeVisible();
  });
});
