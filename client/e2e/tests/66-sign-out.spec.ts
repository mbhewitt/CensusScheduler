import { expect, type Page, type Route, test } from "@playwright/test";

import {
  fillVolunteerAutocomplete,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";

// Signing out: the screen waits for the server, and the next person sees
// nothing that was fetched for the last one.
const first = makeTestVolunteer({
  passcode: "6601",
  playaName: "E2E Sign Out First",
  shiftboardId: 9_066_001,
});
const second = makeTestVolunteer({
  passcode: "6602",
  playaName: "E2E Sign Out Second",
  shiftboardId: 9_066_002,
});

const clickSignOut = async (page: Page) => {
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
};
const hasSessionCookie = async (page: Page) =>
  (await page.context().cookies()).some((c) => c.name === "census-session");

test.describe("signing out", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [first, second]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await getPool().execute(
      `INSERT INTO op_photos (shiftboard_id, year, original_ref, file_ref,
         sha256, width, height, description, consent_at)
       VALUES (?, 2026, 'e2e', 'e2e', REPEAT('6', 64), 500, 300, ?, NOW())`,
      [first.shiftboardId, "E2E photo of the first person"]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("says signed out only once the server has; until then, a retry", async ({
    page,
  }) => {
    await signInAs(page, first);
    const held: Route[] = [];
    await page.route("**/api/auth/sign-out", (route) => {
      held.push(route);
    });
    await clickSignOut(page);
    await expect(
      page.getByRole("heading", { name: "Signing out…" })
    ).toBeVisible();
    await expect(page.getByText("has signed out")).toHaveCount(0);

    // the server never gets it
    await expect.poll(() => held.length).toBe(1);
    await held[0].abort();
    const failed = page.getByRole("heading", {
      name: "Sign-out did not finish",
    });
    await expect(failed).toBeVisible();
    await expect(page.getByText("has signed out")).toHaveCount(0);
    expect(await hasSessionCookie(page)).toBe(true);

    // reloading does not get past it
    await page.reload();
    await expect(failed).toBeVisible();

    await page.unroute("**/api/auth/sign-out");
    await page.getByRole("button", { name: "Try again" }).click();
    await page.waitForURL(/\/sign-in/);
    await expect(failed).toHaveCount(0);
    expect(await hasSessionCookie(page)).toBe(false);
  });

  test("the next person does not see what was fetched for the last", async ({
    page,
  }) => {
    const photo = page.getByRole("img", {
      name: "E2E photo of the first person",
    });
    await signInAs(page, first);
    await page.goto("/photos");
    await expect(photo).toHaveCount(1);

    await clickSignOut(page);
    await expect(
      page.getByRole("combobox", { name: "Volunteer" })
    ).toBeVisible();

    // the next person signs in and is taken to the photos page without a
    // reload, their own list still on the way
    await page.route(/\/api\/photos\?/, () => {});
    await page.evaluate(() =>
      history.replaceState(null, "", "/sign-in?returnTo=%2Fphotos")
    );
    await fillVolunteerAutocomplete(page, second.playaName);
    await page.locator('input[name="passcode"]').fill(second.passcode);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/photos$/);
    await expect(page.getByText("Choose photos")).toBeVisible();
    await expect(photo).toHaveCount(0);
  });
});
