import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #828: filter the schedule by position ("show me Traffic Tamer spots").
const viewer = makeTestVolunteer({ shiftboardId: 9_000_600 });
const other = makeTestVolunteer({ shiftboardId: 9_000_601 });
const TAMER_SLOT = 9_000_602;
const TAMER_TYPE = 9_000_603;
const PLAIN = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_604,
  categoryName: "E2E Plain Category",
  shiftNameId: 9_000_605,
  shiftName: "E2E Plain Shift",
  shiftTimesId: 9_000_606,
  positionTypeId: 9_000_607,
  positionName: "E2E Plain Position",
  timePositionId: 9_000_608,
};

test.describe("Position filter on the schedule (#828)", () => {
  // the service worker answers /api/shifts from its cache first, so a reload
  // would show the fill from before this test changed it
  test.use({ serviceWorkers: "block" });

  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [viewer, other]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(PLAIN);
    await db.query(
      `INSERT INTO op_position_type (position_type_id, position, create_position)
       VALUES (?, 'E2E Traffic Tamer', 1)`,
      [TAMER_TYPE]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 1, 0, 1)`,
      [TAMER_SLOT, FUTURE_SHIFT.shiftTimesId, TAMER_TYPE]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("shows the shifts with that position and its own spots", async ({ page }) => {
    test.slow();
    await signInAs(page, viewer);
    await page.goto("/shifts");
    await expect(page.getByText("E2E Plain Shift")).toBeVisible();

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: "E2E Traffic Tamer" }).click();
    await page.keyboard.press("Escape");

    const card = page.getByRole("link", { name: /E2E Future Shift/ });
    await expect(card).toContainText("E2E Traffic Tamer: 0 / 1 filled");
    await expect(page.getByText("E2E Plain Shift")).toHaveCount(0);

    // "Open" now means an open Traffic Tamer spot
    await insertVolunteerShift(other.shiftboardId, TAMER_SLOT);
    await page.reload();
    await expect(card).toContainText("E2E Traffic Tamer: 1 / 1 filled");
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByRole("combobox", { name: "Availability" }).click();
    await page.getByRole("option", { name: "Open" }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByText("No shifts match your filters.")).toBeVisible();
  });
});
