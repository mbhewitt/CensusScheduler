import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #482: wide screens show the shift beside the list; others open its page.
const volunteer = makeTestVolunteer({ shiftboardId: 9_000_610 });
const SECOND = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_611,
  categoryName: "E2E Panel Category",
  shiftNameId: 9_000_612,
  shiftName: "E2E Panel Shift",
  shiftTimesId: 9_000_613,
  positionTypeId: 9_000_614,
  positionName: "E2E Panel Position",
  timePositionId: 9_000_615,
};

test.describe("Desktop shift panel (#482)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(SECOND);
  });

  // slow: signs in through the UI (the client session lives in localStorage)
  test.beforeEach(async ({ page }) => {
    test.slow();
    await signInAs(page, volunteer);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("wide: the list stays and the panel follows the clicks", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/shifts");
    const panel = page.getByRole("complementary", { name: "Shift detail" });
    await expect(panel).toContainText("Pick a shift");

    await page.getByRole("link", { name: /E2E Future Shift/ }).click();
    await expect(panel).toContainText("E2E Future Position");
    await expect(page).toHaveURL(/\/shifts$/);

    await page.getByRole("link", { name: /E2E Panel Shift/ }).click();
    await expect(panel).toContainText("E2E Panel Position");
    await expect(panel).not.toContainText("E2E Future Position");

    // signing up from the panel updates the list behind it
    await panel.getByRole("button", { name: "Add this shift" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /E2E Panel Position/ }).click();
    await dialog.getByRole("button", { name: "Add this shift" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByRole("link", { name: /^E2E Panel Position/ })
    ).toContainText("You're signed up");
  });

  test("narrow: the card opens the shift's page", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto("/shifts");
    await page.getByRole("link", { name: /E2E Future Shift/ }).click();
    await expect(page).toHaveURL(
      new RegExp(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`)
    );
  });
});
