import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteFullShift,
  getPool,
  insertFullShift,
  insertVolunteer,
  type TestShiftSetup,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #876 soft-delete audit: deletes refuse while live children exist (the
// dialogs already block; the API now does too), and deleted volunteers /
// removed roles stop counting.
const shift: TestShiftSetup = {
  categoryId: 9_087_601,
  categoryName: "E2E SoftDel Category",
  department: "Gate",
  endTime: "2027-08-30 12:00",
  positionName: "E2E SoftDel Position",
  positionTypeId: 9_087_602,
  shiftName: "E2E SoftDel Type",
  shiftNameId: 9_087_603,
  shiftTimesId: 9_087_604,
  slots: 2,
  startTime: "2027-08-30 09:00",
  timePositionId: 9_087_605,
};
const gone = makeTestVolunteer({
  email: "e2e-softdel@test.local",
  passcode: "8761",
  playaName: "E2E SoftDeleted",
  shiftboardId: 9_087_610,
  worldName: "Soft Deleted",
});
const exAdmin = makeTestVolunteer({
  email: "e2e-exadmin@test.local",
  passcode: "8762",
  playaName: "E2E ExAdmin",
  shiftboardId: 9_087_611,
  worldName: "Ex Admin",
});
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);
let dateId = 0;

test.describe("soft deletes (#876)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await deleteFullShift(shift);
    await insertFullShift(shift);
    const [[d]] = (await getPool().query(
      "SELECT MIN(date_id) AS id FROM op_dates WHERE delete_date=false"
    )) as unknown as [{ id: number }[]];
    dateId = d.id;
    await getPool().execute(
      "UPDATE op_shift_times SET start_date_id=? WHERE shift_times_id=?",
      [dateId, shift.shiftTimesId]
    );
    for (const v of [ADMIN_VOLUNTEER, gone, exAdmin]) await insertVolunteer(v);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(exAdmin.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await assignRole(exAdmin.shiftboardId, ROLE_ADMIN_ID);
    await getPool().execute(
      "UPDATE op_volunteer_roles SET remove_role=true WHERE shiftboard_id=? AND role_id=?",
      [exAdmin.shiftboardId, ROLE_ADMIN_ID]
    );
    await getPool().execute(
      "UPDATE op_volunteers SET delete_volunteer=true WHERE shiftboard_id=?",
      [gone.shiftboardId]
    );
  });

  test.afterAll(async () => {
    // undo anything a failing guard let through
    await getPool().execute(
      "UPDATE op_roles SET delete_role=false WHERE role_id=?",
      [ROLE_BEHAVIORAL_STANDARDS_ID]
    );
    await getPool().execute(
      "UPDATE op_dates SET delete_date=false WHERE date_id=?",
      [dateId]
    );
    await deleteFullShift(shift);
    await cleanupAllTestData();
    await closePool();
  });

  test("deletes refuse while live rows depend on them", async ({ request }) => {
    for (const url of [
      `/api/shifts/categories/${shift.categoryId}`,
      `/api/shifts/positions/${shift.positionTypeId}`,
      `/api/shifts/types/${shift.shiftNameId}`,
      `/api/dates/${dateId}`,
    ]) {
      const res = await request.delete(url, { headers: admin() });
      expect(res.status(), url).toBe(409);
    }
    // a built-in role is refused before any dependency check (#852)
    const bs = await request.delete(
      `/api/roles/${ROLE_BEHAVIORAL_STANDARDS_ID}`,
      {
        headers: admin(),
      }
    );
    expect(bs.status()).toBe(403);
  });

  test("a deleted volunteer can't sign in and isn't listed", async ({
    request,
  }) => {
    // passcode sign-in needs the trusted-tablet cookie; exAdmin is the control
    const signIn = (v: typeof gone) =>
      request.post("/api/sign-in", {
        data: { passcode: v.passcode, shiftboardId: v.shiftboardId },
        headers: {
          cookie: `${DEVICE_COOKIE_NAME}=${buildDeviceCookieValue()}`,
        },
      });
    expect((await signIn(exAdmin)).status()).toBe(200);
    expect((await signIn(gone)).status()).toBe(404);
    for (const url of ["/api/volunteers", "/api/volunteers/dropdown"]) {
      const res = await request.get(url, { headers: admin() });
      expect(res.ok(), url).toBe(true);
      const ids = ((await res.json()) as { shiftboardId: number }[]).map(
        (v) => v.shiftboardId
      );
      expect(ids, url).not.toContain(gone.shiftboardId);
      expect(ids, url).toContain(exAdmin.shiftboardId);
    }
  });

  test("a removed Admin role no longer passes the admin gate", async ({
    request,
  }) => {
    const res = await request.post("/api/admin/backfill-notify", {
      headers: as(exAdmin.shiftboardId),
    });
    expect(res.status()).toBe(403);
  });
});
