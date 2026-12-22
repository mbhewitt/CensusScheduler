import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";

// P39 (UX-08): on a shared tablet (5-minute sign-out) a person with unsaved
// text is told a minute ahead, and can stay.
test.describe("Notice before the idle sign-out", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(
      SHIFT_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("warns only with unsaved text, stays on request, still signs out", async ({
    page,
  }) => {
    await page.clock.install();
    await signInAsBuiltinAdmin(page);
    // the five-minute sign-out is for provisioned (shared) tablets
    await page.context().addCookies([
      {
        name: DEVICE_COOKIE_NAME,
        url: "http://localhost:3000",
        value: buildDeviceCookieValue(),
      },
    ]);
    const roster = `/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`;
    const tabletKnown = page.waitForResponse(/\/api\/auth\/device/);
    await page.goto(roster);
    await tabletKnown;
    const warning = page.getByRole("alertdialog");
    const edit = page.getByRole("button", { name: "Edit this shift" });
    await expect(edit).toBeVisible();

    // nothing typed: no notice
    await page.clock.fastForward("04:05");
    await expect(warning).toBeHidden();

    await edit.click();
    const notes = page.getByLabel("Notes");
    await notes.fill("typed and not saved yet");
    await page.clock.fastForward("04:05");
    await expect(warning).toContainText("signed out in a minute");
    await warning.getByRole("button", { name: "Stay signed in" }).click();
    await expect(warning).toBeHidden();

    // the click restarted the clock: four more minutes and they're still here
    await page.clock.fastForward("04:05");
    await expect(warning).toBeVisible();
    await expect(notes).toHaveValue("typed and not saved yet");

    // and if nobody answers, the sign-out is not postponed
    await page.clock.fastForward("01:00");
    await page.waitForURL(/\/sign-in/);
    await expect(warning).toBeHidden();
  });
});
