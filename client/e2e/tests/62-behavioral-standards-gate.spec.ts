import { expect, test, type Page } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import {
  DEVICE_COOKIE_NAME,
  provisionTabletDevice,
} from "../helpers/device";
import { makeTestVolunteer } from "../fixtures/test-data";

// #647: on playa a first sign-in has to sign the Behavioral Standards before
// anything else. The gate is in the header, on-playa builds (and tablets).
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_621,
  playaName: "E2E Gate Unsigned",
  worldName: "Gate Unsigned",
  email: "e2e-gate@test.local",
  passcode: "6470",
});
const WEB_VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_622,
  playaName: "E2E Gate Web",
  worldName: "Gate Web",
  email: "e2e-gate-web@test.local",
  passcode: "6472",
});
const NEW_EMAIL = "e2e-gate-new@test.local";

const signIn = async (page: Page, playaName: string, passcode: string) => {
  await provisionTabletDevice(page.context());
  await page.goto("/sign-in");
  const who = page.getByRole("combobox", { name: "Volunteer" });
  await who.click();
  await who.fill(playaName);
  await page.getByRole("option", { name: new RegExp(playaName) }).click();
  await page.locator('input[name="passcode"]').fill(passcode);
  await page.getByRole("button", { name: "Sign in" }).click();
};
const gate = /\/roles\/behavioral-standards\/\d+/;
const sign = async (page: Page) => {
  await page.getByRole("checkbox", { name: /I understand/ }).check();
  await page.getByRole("button", { name: "Sign agreement" }).click();
  await page.waitForURL(/\/volunteers\/\d+\/info/);
};

test.describe("Behavioral Standards on first sign-in (#647)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
    await insertVolunteer(WEB_VOLUNTEER);
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_volunteers WHERE email = ?", [
      NEW_EMAIL,
    ]);
    await cleanupAllTestData();
    await closePool();
  });

  test("an unsigned volunteer is held on the agreement until signing", async ({
    page,
  }) => {
    await signIn(page, VOLUNTEER.playaName, VOLUNTEER.passcode);
    await expect(page).toHaveURL(gate, { timeout: 20_000 });

    // no way round it
    await page.goto("/shifts");
    await expect(page).toHaveURL(gate, { timeout: 20_000 });

    await sign(page);
    await page.goto("/shifts");
    await expect(page.getByRole("heading", { name: "Shifts" })).toBeVisible();
    await expect(page).toHaveURL(/\/shifts$/);
  });

  // off-playa builds only, so CI's on-playa build skips it
  test("off-playa, a web browser isn't held", async ({ page }) => {
    test.skip(
      process.env.NEXT_PUBLIC_PIN_ENABLED !== "false",
      "every browser is on-playa on this build"
    );
    await signIn(page, WEB_VOLUNTEER.playaName, WEB_VOLUNTEER.passcode);
    await expect(page).toHaveURL(gate, { timeout: 20_000 }); // a tablet is
    await page.context().clearCookies({ name: DEVICE_COOKIE_NAME });
    await page.evaluate(() => sessionStorage.clear());
    await page.goto("/shifts");
    await expect(page.getByRole("heading", { name: "Shifts" })).toBeVisible();
    // long enough for the header's redirect to have fired if it were going to
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(/\/shifts$/);
  });

  test("so is a walk-up's brand-new account", async ({ page }) => {
    await provisionTabletDevice(page.context());
    await page.goto("/volunteers/account/create");
    await page.getByLabel("Playa / preferred name").fill("E2E Gate Walkup");
    await page.getByLabel("Default world name").fill("Gate Walkup");
    await page.getByLabel("Email").fill(NEW_EMAIL);
    await page.getByLabel("Location").fill("Camp E2E");
    await page.locator('input[name="passcodeCreate"]').fill("6471");
    await page.locator('input[name="passcodeConfirm"]').fill("6471");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText(/has been created/i)).toBeVisible();
    await expect(page).toHaveURL(/\/(sign-in|roles\/behavioral-standards)/, {
      timeout: 20_000,
    });

    await signIn(page, "E2E Gate Walkup", "6471");
    await expect(page).toHaveURL(gate, { timeout: 20_000 });
    const [[row]] = await getPool().query<RowDataPacket[]>(
      "SELECT shiftboard_id FROM op_volunteers WHERE email = ?",
      [NEW_EMAIL]
    );
    expect(page.url()).toContain(String(row.shiftboard_id));
  });
});
