import { test, expect } from "@playwright/test";
import dayjs from "dayjs";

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

// #615: op_dates.datename is a short code; screens spell it out
const DATE_ID = 9_000_550;
const CODE = "PostFri"; // a day the reference seed does not use
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_551,
  playaName: "E2E DayNames",
  worldName: "Day Names",
  email: "e2e-day-names@test.local",
  passcode: "5510",
});

const deleteDate = async () => {
  await getPool().execute(
    "UPDATE op_shift_times SET start_date_id=NULL WHERE start_date_id=?",
    [DATE_ID]
  );
  await getPool().execute("DELETE FROM op_dates WHERE date_id=?", [DATE_ID]);
};

test.describe("event days are spelled out (#615)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await deleteDate();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      volunteer.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
    await getPool().execute(
      "INSERT INTO op_dates (date_id, date, datename) VALUES (?, ?, ?)",
      [DATE_ID, dayjs().add(7, "day").format("YYYY-MM-DD"), CODE]
    );
    await getPool().execute(
      "UPDATE op_shift_times SET start_date_id=? WHERE shift_times_id=?",
      [DATE_ID, FUTURE_SHIFT.shiftTimesId]
    );
  });

  test.afterAll(async () => {
    await deleteDate();
    await cleanupAllTestData();
    await closePool();
  });

  for (const [screen, path] of [
    ["shift table", "/shifts"],
    ["account page", `/volunteers/${volunteer.shiftboardId}/account`],
    ["schedule", `/volunteers/${volunteer.shiftboardId}/schedule`],
  ]) {
    test(`${screen} shows the day, not the code`, async ({ page }) => {
      await signInAs(page, volunteer);
      await page.goto(path);
      await expect(
        page.getByText(/- Post-event Friday/).first()
      ).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(CODE)).toHaveCount(0);
    });
  }
});
