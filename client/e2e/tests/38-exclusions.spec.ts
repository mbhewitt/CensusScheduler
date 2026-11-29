import { test, expect } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";

// #848 (Mew 2026-11-29): exclusions are roles. A shift type or position can
// be hidden from a role; NoLogin ends the session; DoNotContact gets no email.
const ROLE_NO_LOGIN_ID = 2000040;
const ROLE_DO_NOT_CONTACT_ID = 2000043;
const HIDE_ROLE_ID = 9_000_510;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_511,
  playaName: "E2E Excluded",
  worldName: "Excluded Tester",
  email: "e2e-excluded@test.local",
  passcode: "5110",
});
const HIDDEN_SHIFT = {
  ...FUTURE_SHIFT,
  categoryId: 9_000_512,
  categoryName: "E2E Hidden Category",
  shiftNameId: 9_000_513,
  shiftName: "E2E Hidden Shift",
  shiftTimesId: 9_000_514,
  positionTypeId: 9_000_515,
  positionName: "E2E Hidden Position",
  timePositionId: 9_000_516,
};
const asVolunteer = {
  Cookie: buildSessionCookieHeader(volunteer.shiftboardId),
};
const addBody = (timePositionId: number) =>
  JSON.stringify({ shiftboardId: volunteer.shiftboardId, timePositionId });

test.describe("Exclusions (#848)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
      volunteer.email,
    ]);
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertRole(HIDE_ROLE_ID, "E2E No Hidden Shift");
    await insertFullShift(FUTURE_SHIFT);
    await insertFullShift(HIDDEN_SHIFT);
    await db.execute(
      "UPDATE op_position_type SET hidden_role_id = ? WHERE position_type_id = ?",
      [HIDE_ROLE_ID, HIDDEN_SHIFT.positionTypeId]
    );
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_email_queue WHERE `to` = ?", [
      volunteer.email,
    ]);
    await cleanupAllTestData();
    await closePool();
  });

  test("hidden position: not listed, not signable, flagged for admins", async ({
    page,
    request,
  }) => {
    const listed = async (headers?: Record<string, string>) => {
      const res = await request.get("/api/shifts", { headers });
      const list: { id: number }[] = await res.json();
      return list.some(({ id }) => id === HIDDEN_SHIFT.shiftTimesId);
    };
    expect(await listed(asVolunteer)).toBe(true);

    await assignRole(volunteer.shiftboardId, HIDE_ROLE_ID);
    expect(await listed(asVolunteer)).toBe(false);
    const detail = await request.get(
      `/api/shifts/${HIDDEN_SHIFT.shiftTimesId}/volunteers`,
      { headers: asVolunteer }
    );
    expect(detail.status()).toBe(404);

    // a hard block: neither the volunteer nor an admin can add them
    const self = await request.post(
      `/api/shifts/${HIDDEN_SHIFT.shiftTimesId}/volunteers`,
      { data: addBody(HIDDEN_SHIFT.timePositionId), headers: asVolunteer }
    );
    expect(self.ok()).toBe(false);
    await signInAsBuiltinAdmin(page);
    const byAdmin = await page.request.post(
      `/api/shifts/${HIDDEN_SHIFT.shiftTimesId}/volunteers`,
      { data: addBody(HIDDEN_SHIFT.timePositionId) }
    );
    expect(byAdmin.ok()).toBe(false);
    expect(await byAdmin.text()).toContain("excluded");

    // signed up before the exclusion: the admin roster flags the row
    await insertVolunteerShift(
      volunteer.shiftboardId,
      HIDDEN_SHIFT.timePositionId
    );
    const roster = await page.request.get(
      `/api/shifts/${HIDDEN_SHIFT.shiftTimesId}/volunteers`
    );
    const { volunteerList } = await roster.json();
    expect(volunteerList).toEqual([
      expect.objectContaining({
        isExcluded: true,
        shiftboardId: volunteer.shiftboardId,
      }),
    ]);
  });

  test("DoNotContact: no email, even when only the address is known", async ({
    page,
  }) => {
    await assignRole(volunteer.shiftboardId, ROLE_DO_NOT_CONTACT_ID);
    await signInAsBuiltinAdmin(page);
    const res = await page.request.post(
      `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`,
      { data: addBody(FUTURE_SHIFT.timePositionId) }
    );
    expect(res.status()).toBe(201);
    // give the fire-and-forget notify a moment before asserting nothing came
    await page.waitForTimeout(1500);
    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM op_email_queue WHERE `to` LIKE ?",
      [`%${volunteer.email}%`]
    );
    expect(Number(rows[0].n)).toBe(0);
  });

  test("NoLogin: a live session gets 401 on its next request", async ({
    request,
  }) => {
    const before = await request.get("/api/auth/session", {
      headers: asVolunteer,
    });
    expect(before.status()).toBe(200);
    await assignRole(volunteer.shiftboardId, ROLE_NO_LOGIN_ID);
    const after = await request.get("/api/auth/session", {
      headers: asVolunteer,
    });
    expect(after.status()).toBe(401);
  });
});
