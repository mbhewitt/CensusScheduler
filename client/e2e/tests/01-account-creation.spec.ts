import { test, expect } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { closePool, cleanupAllTestData, getPool } from "../helpers/db";
import {
  buildDeviceCookieValue,
  DEVICE_COOKIE_NAME,
  provisionTabletDevice,
} from "../helpers/device";

const tablet = {
  cookie: `${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue()}`,
};

test.describe("Account Creation", () => {
  // new accounts are made on a tablet
  test.beforeEach(async ({ context }) => {
    await provisionTabletDevice(context);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("creates the account: fields saved, id from the 10M+ range (#226)", async ({
    page,
  }) => {
    await page.goto("/volunteers/account/create");

    await page.getByLabel("Playa / preferred name").fill("E2E Sparkle");
    await page.getByLabel("Default world name").fill("Jane Doe");
    await page.getByLabel("Email").fill("e2e-sparkle@test.local");
    await page.getByLabel("Location").fill("Camp E2E at 3:00 & Esplanade");

    // Password fields need locator by name attribute (type=password has no textbox role)
    await page.locator('input[name="passcodeCreate"]').fill("5678");
    await page.locator('input[name="passcodeConfirm"]').fill("5678");

    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page.getByText(/has been created/i)).toBeVisible({
      timeout: 10_000,
    });
    await expect(page).not.toHaveURL(/\/volunteers\/account\/create/);

    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT shiftboard_id, location, world_name FROM op_volunteers WHERE email = ?",
      ["e2e-sparkle@test.local"]
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      location: "Camp E2E at 3:00 & Esplanade",
      world_name: "Jane Doe",
    });
    expect(Number(rows[0].shiftboard_id)).toBeGreaterThanOrEqual(10_000_000);
  });

  test("a second account for the same email is refused, any case (#207)", async ({
    request,
  }) => {
    const create = (email: string) =>
      request.post("/api/volunteers/account", {
        data: JSON.stringify({
          email,
          location: "",
          passcodeCreate: "1234",
          playaName: "E2E Twin",
          worldName: "E2E Twin",
        }),
        headers: tablet,
      });
    expect((await create("e2e-twin@test.local")).status()).toBe(201);
    expect((await create(" E2E-Twin@Test.Local ")).status()).toBe(409);
  });

  test("should show validation errors for empty required fields", async ({
    page,
  }) => {
    await page.goto("/volunteers/account/create");

    // Click create without filling anything
    await page.getByRole("button", { name: "Create account" }).click();

    // Should stay on the same page (not redirect)
    await expect(page).toHaveURL(/\/volunteers\/account\/create/);
  });

  test("should reject passcode that is not 4 digits", async ({ page }) => {
    await page.goto("/volunteers/account/create");

    await page.getByLabel("Playa / preferred name").fill("E2E BadPin");
    await page.getByLabel("Default world name").fill("Bad Pin");
    await page.getByLabel("Email").fill("e2e-badpin@test.local");

    // Try a 3-digit passcode
    const passcodeField = page.locator('input[name="passcodeCreate"]');
    await passcodeField.fill("123");
    await passcodeField.blur();

    // Try to submit - should fail validation
    await page.getByRole("button", { name: "Create account" }).click();

    // Should stay on create page
    await expect(page).toHaveURL(/\/volunteers\/account\/create/);
  });

  test("should reject mismatched passcode confirmation", async ({ page }) => {
    await page.goto("/volunteers/account/create");

    await page.getByLabel("Playa / preferred name").fill("E2E Mismatch");
    await page.getByLabel("Default world name").fill("Mismatch User");
    await page.getByLabel("Email").fill("e2e-mismatch@test.local");
    await page.locator('input[name="passcodeCreate"]').fill("1234");
    await page.locator('input[name="passcodeConfirm"]').fill("5678");

    // Submit
    await page.getByRole("button", { name: "Create account" }).click();

    // Should show mismatch error and stay on page
    await expect(page).toHaveURL(/\/volunteers\/account\/create/);
    await expect(page.getByText(/must match/i)).toBeVisible({ timeout: 5_000 });
  });

  test("anywhere but a tablet, sign-up points to Burner Profile", async ({
    context,
    page,
    request,
  }) => {
    await context.clearCookies();
    await page.goto("/volunteers/account/create");
    await expect(
      page.getByRole("link", { name: "Sign in with Burner Profile" })
    ).toHaveAttribute("href", "/api/auth/okta");
    await expect(
      page.getByRole("button", { name: "Create account" })
    ).toHaveCount(0);

    const res = await request.post("/api/volunteers/account", {
      data: JSON.stringify({
        email: "e2e-away@test.local",
        location: "",
        passcodeCreate: "1234",
        playaName: "E2E Away",
        worldName: "E2E Away",
      }),
    });
    expect(res.status()).toBe(403);
    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT shiftboard_id FROM op_volunteers WHERE email = ?",
      ["e2e-away@test.local"]
    );
    expect(rows).toHaveLength(0);
  });

  test("should navigate to create account from sign-in page", async ({
    page,
  }) => {
    // The "Create account" button lives in the passcode block, which only
    // renders on a provisioned tablet.
    await page.goto("/sign-in");

    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/volunteers\/account\/create/);
  });
});
