import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
  setArrivalDate,
} from "../helpers/db";
import { DEVICE_COOKIE_NAME } from "../helpers/device";
import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #626: the arrival date can be blanked again ("not known yet").
const DATE_ID_MON = 13; // reference seed
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_601,
  playaName: "E2E Blank Arrival",
  worldName: "Blank Arrival",
  email: "e2e-blank-arrival@test.local",
  passcode: "6260",
  location: "", // keeps the plans checklist item open
});
const info = `/api/volunteers/${VOLUNTEER.shiftboardId}/info`;

test.describe("Blanking the arrival date (#626)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
    await assignRole(VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test.beforeEach(async () => {
    await setArrivalDate(VOLUNTEER.shiftboardId, DATE_ID_MON);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("the API clears it", async ({ page }) => {
    await signInAs(page, VOLUNTEER);
    const res = await page.request.patch(info, {
      data: JSON.stringify({ arrivalDateId: null }),
    });
    expect(res.status()).toBe(200);
    const body = await (await page.request.get(info)).json();
    expect(body.arrivalDate).toBeNull();
    expect(body.arrivalAutoSet).toBe(false);
  });

  // the field exists off-playa only (#646), so CI's on-playa build skips this
  test("choosing '— Select —' on the checklist clears it", async ({
    page,
  }) => {
    test.skip(
      process.env.NEXT_PUBLIC_PIN_ENABLED !== "false",
      "no arrival field on the on-playa build"
    );
    await signInAs(page, VOLUNTEER);
    // signing in used a tablet, which counts as on-playa: be a web browser
    await page.context().clearCookies({ name: DEVICE_COOKIE_NAME });
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(`/volunteers/${VOLUNTEER.shiftboardId}/info`);

    await page.getByRole("combobox").filter({ hasText: /Mon/ }).click();
    await page.getByRole("option", { name: "— Select —" }).click();
    await expect(page.getByText("Arrival date updated")).toBeVisible();

    await page.reload();
    await expect(
      page.getByRole("combobox").filter({ hasText: "— Select —" })
    ).toBeVisible({ timeout: 10_000 });
    const body = await (await page.request.get(info)).json();
    expect(body.arrivalDate).toBeNull();
  });
});
