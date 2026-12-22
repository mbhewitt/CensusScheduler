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
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #740: read what each position is, and whether you qualify, before starting
// the sign-up; one tap from the position you picked.
const GATE_ROLE_ID = 9_000_570;
const GATED_TYPE = 9_000_571;
const GATED_SLOT = 9_000_572;
const volunteer = makeTestVolunteer({ shiftboardId: 9_000_573 });

test.describe("Position details before sign-up (#740)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertRole(GATE_ROLE_ID, "E2E Choice Keeper");
    await insertFullShift(FUTURE_SHIFT);
    await db.query(
      "UPDATE op_position_type SET position_details = 'Walk the lanes and sample.' WHERE position_type_id = ?",
      [FUTURE_SHIFT.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_position_type (position_type_id, position, position_details, role_id, create_position)
       VALUES (?, 'E2E Choice Gated', 'Lead the sampling team.', ?, 1)`,
      [GATED_TYPE, GATE_ROLE_ID]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 1, 0, 1)`,
      [GATED_SLOT, FUTURE_SHIFT.shiftTimesId, GATED_TYPE]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("compare positions, then sign up from one", async ({ page }) => {
    test.slow();
    await signInAs(page, volunteer);
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);

    // one line per position to compare; details on tap
    const row = (name: string) =>
      page.locator(".MuiAccordion-root", { hasText: name });
    const open = row("E2E Future Position");
    const gated = row("E2E Choice Gated");
    await expect(open).toContainText("3 of 3 open");
    await expect(gated).toContainText("Not available to you");
    await expect(page.getByText("Walk the lanes and sample.")).toBeHidden();
    await open.getByRole("button", { name: /E2E Future Position/ }).click();
    await gated.getByRole("button", { name: /E2E Choice Gated/ }).click();
    await expect(open).toContainText("Walk the lanes and sample.");
    await expect(gated).toContainText("Lead the sampling team.");
    await expect(gated).toContainText("requires the E2E Choice Keeper role");
    await expect(
      gated.getByRole("button", { name: "Sign up for this position" })
    ).toBeDisabled();
    // the single button is replaced by one per position
    await expect(
      page.getByRole("button", { name: "Add this shift" })
    ).toHaveCount(0);

    await open
      .getByRole("button", { name: "Sign up for this position" })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("combobox", { name: "Position" })
    ).toContainText("E2E Future Position");
    await dialog.getByRole("button", { name: "Add this shift" }).click();
    await expect(dialog).toBeHidden();

    await expect(open).toContainText("Signed up");
    await expect(
      page.getByRole("button", { name: "Sign up for this position" })
    ).toHaveCount(0);
  });
});
