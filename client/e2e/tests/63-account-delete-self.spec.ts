import { expect, type Page, test } from "@playwright/test";

import {
  fillVolunteerAutocomplete,
  makeTestVolunteer,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";

// #209: delete your own account. Off playa only; the route's rules are in
// tests/unit/accountDelete.test.ts.
const volunteer = makeTestVolunteer({
  passcode: "6301",
  playaName: "E2E Leaving",
  shiftboardId: 9_063_201,
});

const isOnPlayaBuild = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";

const signIn = async (page: Page) => {
  await provisionTabletDevice(page.context());
  await page.goto("/sign-in");
  await fillVolunteerAutocomplete(page, volunteer.playaName);
  await page.locator('input[name="passcode"]').fill(volunteer.passcode);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/sign-in/, { timeout: 20_000 });
};

const openProfile = async (page: Page) => {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "My profile" }).click();
  await expect(
    page.getByRole("heading", { name: "Delete account" })
  ).toBeVisible();
};

test.describe("delete my account (#209)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    // signed, so sign-in does not divert to the standards page
    await getPool().execute(
      "INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES (?, 1000012, 1)",
      [volunteer.shiftboardId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("not offered or accepted on a playa tablet", async ({ page }) => {
    await signIn(page);
    await openProfile(page);
    await expect(
      page.getByRole("button", { name: "Delete my account" })
    ).toHaveCount(0);
    const res = await page.request.delete(
      `/api/volunteers/${volunteer.shiftboardId}/account`,
      {
        data: JSON.stringify({ confirm: "DELETE" }),
        headers: { "content-type": "text/plain" },
      }
    );
    expect(res.status()).toBe(403);
  });

  test("off playa, deleting erases the account and signs out", async ({
    page,
  }) => {
    test.skip(isOnPlayaBuild, "needs the off-playa build");
    await signIn(page);
    // Same signed-in browser, no longer a tablet.
    await page.context().clearCookies({ name: "census-device" });
    await page.evaluate(() => sessionStorage.clear());
    await page.reload();
    await openProfile(page);

    await page.getByRole("button", { name: "Delete my account" }).click();
    const confirm = page.getByRole("button", { name: "Delete permanently" });
    await expect(confirm).toBeDisabled();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await confirm.click();

    await expect(page).toHaveURL(/sign-in/);
    const [rows] = await getPool().execute(
      "SELECT 1 FROM op_volunteers WHERE shiftboard_id = ?",
      [volunteer.shiftboardId]
    );
    expect(rows).toHaveLength(0);
  });
});
