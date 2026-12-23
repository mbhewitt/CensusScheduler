import { expect, type Page, test } from "@playwright/test";

import {
  CURRENT_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";

// #490: "View/Add Census shifts" stays at the top, and is ticked once there is
// a shift and every shift requirement is met.
const ROLE_CENSUS_LAB_CAMP_ID = 2000009;
const volunteer = makeTestVolunteer({
  passcode: "6101",
  playaName: "E2E Pinned Shifts",
  shiftboardId: 9_061_001,
});
const labCamper = makeTestVolunteer({
  passcode: "6102",
  playaName: "E2E Pinned Camper",
  shiftboardId: 9_061_002,
});

// the info endpoint lists only shifts that have a start date
const DATE_ID = 9_061_003;
const removeDate = () =>
  getPool().execute("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);

const shiftsItem = async (page: Page, shiftboardId: number) => {
  await page.goto(`/volunteers/${shiftboardId}/info`);
  const item = page.getByRole("button", { name: "View/Add Census shifts" });
  // visible without opening "completed items"
  await expect(item).toBeVisible({ timeout: 20_000 });
  return item;
};

test.describe("pinned shifts checklist item (#490)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await removeDate();
    await insertFullShift(CURRENT_SHIFT);
    await getPool().execute(
      "INSERT INTO op_dates (date_id, date, datename) VALUES (?, '2001-01-02', 'E2E Pinned')",
      [DATE_ID]
    );
    await getPool().execute(
      "UPDATE op_shift_times SET start_date_id = ?, end_date_id = ? WHERE shift_times_id = ?",
      [DATE_ID, DATE_ID, CURRENT_SHIFT.shiftTimesId]
    );
    for (const v of [volunteer, labCamper]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(labCamper.shiftboardId, ROLE_CENSUS_LAB_CAMP_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await removeDate();
    await closePool();
  });

  test("is unticked with no shift, ticked and still on top with one", async ({
    page,
  }) => {
    await signInAs(page, volunteer);
    let item = await shiftsItem(page, volunteer.shiftboardId);
    await expect(item.getByRole("img", { name: "Done" })).toHaveCount(0);

    await insertVolunteerShift(
      volunteer.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );
    item = await shiftsItem(page, volunteer.shiftboardId);
    await expect(item.getByRole("img", { name: "Done" })).toBeVisible();
  });

  test("stays unticked while a shift requirement is open", async ({ page }) => {
    // a lab camper with a shift, but no Camp Steward shift
    await insertVolunteerShift(
      labCamper.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );
    await signInAs(page, labCamper);
    const item = await shiftsItem(page, labCamper.shiftboardId);
    await expect(
      page.getByText(/Camp Steward shift|shift requirements/).first()
    ).toBeVisible();
    await expect(item.getByRole("img", { name: "Done" })).toHaveCount(0);
  });
});
