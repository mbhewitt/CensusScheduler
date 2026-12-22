import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// UX review package D: one thing to do next (UX-27)
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_801,
  playaName: "E2E Checklist",
  location: "",
});

test.describe("Checklist", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    // without it the on-playa build sends them to the standards page first
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("counts what's done and opens only the next thing", async ({ page }) => {
    await signInAs(page, volunteer);

    await expect(page.getByText(/^\d+ of \d+ done$/)).toBeVisible();
    const open = page.locator(
      '.MuiAccordionSummary-root[aria-expanded="true"]'
    );
    await expect(open).toHaveCount(1);
    await expect(open).toContainText("Action needed");

    // the others still open by keyboard
    const plans = page.getByRole("button", { name: /Tell us your plans/ });
    await expect(plans).toHaveAttribute("aria-expanded", "false");
    await plans.press("Enter");
    await expect(plans).toHaveAttribute("aria-expanded", "true");
    await expect(open).toHaveCount(2);

    // the list of your shifts is not a to-do
    await expect(
      page.getByRole("button", { name: /View my current shifts/ })
    ).not.toContainText("Action needed");
  });
});
