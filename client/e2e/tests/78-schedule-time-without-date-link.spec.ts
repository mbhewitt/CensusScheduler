import { expect, test } from "@playwright/test";
import dayjs from "dayjs";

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

// A shift time with no date link (start_date_id) headed its day "Invalid Date".
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_781,
  playaName: "E2E No Link",
  worldName: "Nolink Tester",
  email: "e2e-no-link@test.local",
  passcode: "7878",
});
const day = FUTURE_SHIFT.startTime.slice(0, 10);

test.describe("Schedule: a shift time with no date link", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(VOLUNTEER);
    await assignRole(VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("takes its date from the start time, open or signed up", async ({
    page,
  }) => {
    await signInAs(page, VOLUNTEER);
    const open = await (await page.request.get("/api/shifts")).json();
    expect(
      open.find((s: { id: number }) => s.id === FUTURE_SHIFT.shiftTimesId)
    ).toMatchObject({ date: day });

    await insertVolunteerShift(
      VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
    const mine = await (
      await page.request.get(
        `/api/volunteers/${VOLUNTEER.shiftboardId}/shifts`
      )
    ).json();
    expect(mine[0].shift.date).toBe(day);

    await page.goto(`/volunteers/${VOLUNTEER.shiftboardId}/schedule`);
    await expect(
      page.getByText(dayjs(day).format("MMM DD"), { exact: true }).first()
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Invalid Date")).toHaveCount(0);

    // the shift's own page heads itself with the same date
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    await expect(
      page.getByRole("heading", { name: dayjs(day).format("MMM DD") })
    ).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText("Invalid Date")).toHaveCount(0);
  });
});
