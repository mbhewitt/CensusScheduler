import { type APIRequestContext, expect, test } from "@playwright/test";

import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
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

// #404 item 3: on playa (this build) you can't drop your own critical shift;
// a coordinator or Admin removes you.
const volunteer = makeTestVolunteer({
  passcode: "6201",
  playaName: "E2E Critical Holder",
  shiftboardId: 9_062_001,
});
const admin = makeTestVolunteer({
  passcode: "6202",
  playaName: "E2E Critical Admin",
  shiftboardId: 9_062_002,
});

const signup = {
  shiftboardId: volunteer.shiftboardId,
  timePositionId: FUTURE_SHIFT.timePositionId,
};
const remove = (request: APIRequestContext, url: string) =>
  request.delete(url, {
    data: JSON.stringify(signup),
    headers: { "content-type": "text/plain" },
  });
const isSignedUp = async () => {
  const [rows] = await getPool().execute(
    `SELECT 1 FROM op_volunteer_shifts
     WHERE shiftboard_id = ? AND time_position_id = ? AND NOT remove_shift`,
    [signup.shiftboardId, signup.timePositionId]
  );
  return (rows as unknown[]).length === 1;
};
const setCritical = (critical: number) =>
  getPool().execute(
    "UPDATE op_position_type SET critical = ? WHERE position_type_id = ?",
    [critical, FUTURE_SHIFT.positionTypeId]
  );

test.describe("on-playa critical self-removal (#404)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
    for (const v of [volunteer, admin]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await insertVolunteerShift(signup.shiftboardId, signup.timePositionId);
    await setCritical(1);
  });

  test.afterAll(async () => {
    await setCritical(0);
    await cleanupAllTestData();
    await closePool();
  });

  test("both remove routes refuse the volunteer", async ({ page }) => {
    await signInAs(page, volunteer);
    for (const url of [
      `/api/volunteers/${volunteer.shiftboardId}/shifts`,
      `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`,
    ]) {
      const res = await remove(page.request, url);
      expect(res.status()).toBe(403);
      expect((await res.json()).message).toContain("critical position");
    }
    expect(await isSignedUp()).toBe(true);
  });

  test("the remove dialog says what to do instead", async ({ page }) => {
    await signInAs(page, volunteer);
    await page.goto(`/volunteers/${volunteer.shiftboardId}/schedule`);
    await page.getByRole("button", { name: "Remove", exact: true }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("coordinator in person");
    await expect(
      dialog.getByRole("button", { name: "Remove shift" })
    ).toHaveCount(0);
  });

  test("an Admin can remove them", async ({ page }) => {
    await signInAs(page, admin);
    const res = await remove(
      page.request,
      `/api/volunteers/${volunteer.shiftboardId}/shifts`
    );
    expect(res.status()).toBe(200);
    expect(await isSignedUp()).toBe(false);
  });

  test("a shift that isn't critical can still be dropped", async ({ page }) => {
    await setCritical(0);
    await getPool().execute(
      `UPDATE op_volunteer_shifts SET remove_shift = false, add_shift = true
       WHERE shiftboard_id = ? AND time_position_id = ?`,
      [signup.shiftboardId, signup.timePositionId]
    );
    await signInAs(page, volunteer);
    const res = await remove(
      page.request,
      `/api/volunteers/${volunteer.shiftboardId}/shifts`
    );
    expect(res.status()).toBe(200);
    expect(await isSignedUp()).toBe(false);
  });
});
