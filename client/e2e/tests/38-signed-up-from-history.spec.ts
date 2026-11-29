import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #876 b (Mew 2026-11-29 "a"): the roster's "Signed up" comes from row
// history: when and by whom the current signup was made. Admins only.
const volunteer = makeTestVolunteer({
  email: "e2e-signedup@test.local",
  passcode: "8763",
  playaName: "E2E SignedUp",
  shiftboardId: 9_087_620,
  worldName: "Signed Up",
});
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
type Row = { shiftboardId: number; signedUp?: { at: string; by: string } };
const roster = async (
  request: import("@playwright/test").APIRequestContext,
  viewer: number
) => {
  const res = await request.get(
    `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`,
    { headers: as(viewer) }
  );
  expect(res.ok()).toBe(true);
  const { volunteerList } = (await res.json()) as { volunteerList: Row[] };
  return volunteerList.find((v) => v.shiftboardId === volunteer.shiftboardId);
};

test.describe("signed up, from history (#876)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
    for (const v of [ADMIN_VOLUNTEER, volunteer]) await insertVolunteer(v);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("admins see when and by whom; others don't", async ({ request }) => {
    const add = await request.post(
      `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`,
      {
        data: JSON.stringify({
          shiftboardId: volunteer.shiftboardId,
          timePositionId: FUTURE_SHIFT.timePositionId,
        }),
        headers: as(ADMIN_VOLUNTEER.shiftboardId),
      }
    );
    expect(add.status()).toBe(201);

    const seen = await roster(request, ADMIN_VOLUNTEER.shiftboardId);
    expect(seen?.signedUp?.by).toBe(ADMIN_VOLUNTEER.playaName);
    expect(seen?.signedUp?.at).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d/);

    expect((await roster(request, volunteer.shiftboardId))?.signedUp).toBe(
      null
    );
  });
});
