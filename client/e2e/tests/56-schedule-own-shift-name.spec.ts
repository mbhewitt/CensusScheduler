import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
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

// #606: your own signed-up shift showed the position name as its title and the
// department as its Type, because the payload had no shift name.
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_561,
  playaName: "E2E Sched Own",
  worldName: "Schedule Tester",
  email: "e2e-sched-own@test.local",
  passcode: "5656",
});

test.describe("Schedule: your own shift (#606)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
    // unsigned, the on-playa build would hold them on the agreement
    await assignRole(VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("is named and filtered by the shift, with the position under it", async ({
    page,
  }) => {
    await signInAs(page, VOLUNTEER);
    await page.goto(`/volunteers/${VOLUNTEER.shiftboardId}/schedule`);

    await expect(
      page.getByRole("heading", { name: FUTURE_SHIFT.shiftName })
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByText(`Position: ${FUTURE_SHIFT.positionName}`)
    ).toBeVisible();

    await page.getByRole("button", { name: "Filter" }).click();
    await page.getByRole("combobox", { name: /Type/ }).click();
    await expect(
      page.getByRole("option", { name: FUTURE_SHIFT.shiftName })
    ).toBeVisible();
    // the department is not a shift type
    await expect(
      page.getByRole("option", { name: FUTURE_SHIFT.department })
    ).toHaveCount(0);
  });
});
