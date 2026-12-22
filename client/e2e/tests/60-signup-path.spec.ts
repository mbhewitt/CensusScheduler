import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";
import {
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// UX review package D: find a shift, join, sign up (UX-10, 12, 13, 15, 50)
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_601,
  playaName: "E2E Newcomer",
});

const shift = (n: number, name: string, extra = {}) => ({
  ...FUTURE_SHIFT,
  categoryId: 9_000_610 + n,
  categoryName: `E2E Path Category ${n}`,
  shiftNameId: 9_000_620 + n,
  shiftName: name,
  shiftTimesId: 9_000_630 + n,
  positionTypeId: 9_000_640 + n,
  positionName: `${name} Position`,
  timePositionId: 9_000_650 + n,
  slots: 2,
  ...extra,
});
const open = shift(1, "E2E Path Open");
const full = shift(2, "E2E Path Full", { slots: 0 });
const gated = shift(3, "E2E Path Gated");
// same hours as `open`, so it conflicts once `open` is taken
const clash = shift(4, "E2E Path Clash");
const ROLE_ID = 9_000_660;

const detail = (s: { shiftTimesId: number }) =>
  `/shifts/${s.shiftTimesId}/volunteers`;

test.describe.serial("Sign-up path", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    for (const s of [open, full, gated, clash, CURRENT_SHIFT]) {
      await insertFullShift(s);
    }
    await insertRole(ROLE_ID, "E2E Path Keyholder");
    await getPool().query(
      "UPDATE op_position_type SET role_id = ? WHERE position_type_id = ?",
      [ROLE_ID, gated.positionTypeId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out, the shift page says to sign in", async ({ page }) => {
    await provisionTabletDevice(page.context());
    // a shift still to come, and a walk-up one running now
    for (const s of [open, CURRENT_SHIFT]) {
      await page.goto(detail(s));
      await expect(
        page.getByRole("link", { name: "Sign in to sign up" })
      ).toHaveAttribute(
        "href",
        `/sign-in?returnTo=${encodeURIComponent(detail(s))}`
      );
    }
  });

  test("a walk-up on a running shift isn't asked their own name", async ({
    page,
  }) => {
    await signInAs(page, volunteer);
    await page.goto(detail(CURRENT_SHIFT));
    await page
      .getByRole("button", { name: /Add volunteer|Sign up for this shift/ })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("combobox", { name: "Position" })
    ).toBeVisible();
    // either no name field (self only) or one already holding theirs
    const nameField = dialog.getByRole("combobox", { name: "Volunteer" });
    if (await nameField.count()) {
      await expect(nameField).toHaveValue(/E2E Newcomer/);
    }
  });

  test("full and role-gated shifts say why, with a way on", async ({
    page,
  }) => {
    await signInAs(page, volunteer);
    await page.goto(detail(full));
    await expect(page.getByText("This shift is full.")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "See other shifts" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign up for this shift" })
    ).toHaveCount(0);

    await page.goto(detail(gated));
    await expect(
      page.getByText(
        "E2E Path Gated Position needs the E2E Path Keyholder role."
      )
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ask how to get this role" })
    ).toHaveAttribute("href", "/contact");
  });

  test("sign up from the card, then My shifts, then remove", async ({
    page,
  }) => {
    await signInAs(page, volunteer);
    await page.goto("/shifts");
    const openCard = page.getByRole("link", { name: /E2E Path Open/ });
    await expect(openCard).toContainText("View and sign up");
    await expect(
      page.getByRole("link", { name: /E2E Path Full/ })
    ).not.toContainText("View and sign up");

    await openCard.click();
    await page
      .getByRole("button", { name: "Sign up for this shift" })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Sign up for this shift" })
    ).toBeVisible();
    // signing yourself up asks for the position only
    await expect(
      dialog.getByRole("combobox", { name: "Volunteer" })
    ).toHaveCount(0);
    await dialog.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /E2E Path Open Position/ }).click();
    await dialog.getByRole("button", { name: "Sign up" }).click();
    await expect(dialog).toBeHidden();
    await expect(
      page.getByText("You're signed up as E2E Path Open Position.")
    ).toBeVisible();

    // an overlapping shift says so
    await page.goto(detail(clash));
    await expect(page.getByText(/overlaps a shift you/)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "See my shifts" })
    ).toHaveAttribute("href", "/shifts?mine=1");

    // "My shifts" (avatar menu goes through the old schedule URL)
    await page.goto(`/volunteers/${volunteer.shiftboardId}/schedule`);
    await expect(page).toHaveURL(/\/shifts\?mine=1$/);
    await expect(page.getByText("Only my shifts")).toBeVisible();
    await expect(page.getByRole("link", { name: /E2E Path/ })).toHaveCount(1);

    // removing by keyboard leaves focus somewhere useful
    await page.getByRole("button", { name: "Remove" }).press("Enter");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove shift" })
      .press("Enter");
    await expect(
      page.getByText("You aren't signed up for any shifts yet.")
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Filter" })).toBeFocused();
    await page.getByRole("button", { name: "See all shifts" }).click();
    await expect(page).toHaveURL(/\/shifts$/);
    await expect(openCard).toContainText("View and sign up");
  });

  test("remove from the shift page returns focus to sign up", async ({
    page,
  }) => {
    await getPool().query(
      `INSERT INTO op_volunteer_shifts
         (shiftboard_id, time_position_id, add_shift, remove_shift)
       VALUES (?, ?, 1, 0)
       ON DUPLICATE KEY UPDATE add_shift = 1, remove_shift = 0`,
      [volunteer.shiftboardId, open.timePositionId]
    );
    await signInAs(page, volunteer);
    await page.goto(detail(open));
    await page.getByRole("button", { name: "Remove", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /remove/i })
      .last()
      .click();
    await expect(
      page.getByRole("button", { name: "Sign up for this shift" })
    ).toBeFocused();
  });
});
