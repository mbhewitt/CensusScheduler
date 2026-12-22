import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";

// #645: Developer mode's "On-playa preview". This build is on-playa already, so
// what the preview shows can't be seen here; this covers who gets the switch,
// that it lasts for the tab, and that it can be turned off. The off-playa rule
// is tests/unit/onPlayaPreview.test.ts.
const admin = makeTestVolunteer({
  passcode: "5801",
  playaName: "E2E Preview Admin",
  shiftboardId: 9_058_001,
});

test.describe("on-playa preview (#645)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(admin);
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(admin.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a super admin turns it on, it stays for the tab, and turns off", async ({
    page,
  }) => {
    await signInAs(page, admin);
    await page.goto("/settings");
    const toggle = page.getByRole("checkbox", { name: "On-playa preview" });
    const chip = page.getByRole("button", { name: "On-playa preview" });
    await expect(toggle).not.toBeChecked();
    await expect(chip).toHaveCount(0);

    await toggle.check();
    await expect(chip).toBeVisible();
    await page.reload();
    await expect(toggle).toBeChecked();
    await expect(chip).toBeVisible();

    await page.getByRole("button", { name: "Reset settings" }).click();
    await expect(toggle).not.toBeChecked();
    await expect(chip).toHaveCount(0);
  });
});
