import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  FUTURE_SHIFT,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #807 section 1: a position gives roles to whoever is assigned to it.
const ROLE = 9_000_807;
const FORM_EDITOR_ROLE_ID = 2000044;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_807,
  playaName: "E2E Grantee",
  worldName: "Grant Ee",
  email: "e2e-grantee@test.local",
  passcode: "8070",
});
// publishes setup drafts, but is not an Admin
const editor = makeTestVolunteer({
  shiftboardId: 9_000_808,
  playaName: "E2E Editor807",
  worldName: "Edi Tor",
  email: "e2e-editor807@test.local",
  passcode: "8080",
});
const as = (shiftboardId: number) => ({
  cookie: buildSessionCookieHeader(shiftboardId),
});
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);

test.describe.serial("Roles given on assignment (#807)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    // on playa, signing yourself up needs the behavioral standards (#852)
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(editor);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await assignRole(editor.shiftboardId, FORM_EDITOR_ROLE_ID);
    await insertRole(ROLE, "E2E Area Lead");
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await getPool().execute(
      "DELETE FROM op_position_grant_roles WHERE role_id = ?",
      [ROLE]
    );
    await cleanupAllTestData();
    await closePool();
  });

  const positionUrl = `/api/shifts/positions/${FUTURE_SHIFT.positionTypeId}`;
  const body = (grantRoleIds: number[]) =>
    JSON.stringify({
      critical: false,
      details: "",
      endTimeOffset: 0,
      grantRoleIds,
      hiddenRole: { id: null },
      lead: false,
      name: FUTURE_SHIFT.positionName,
      prerequisite: { id: null },
      role: { id: null },
      startTimeOffset: 0,
    });
  const holds = async () => {
    const [rows] = await getPool().execute(
      `SELECT 1 FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = ? AND remove_role = 0`,
      [volunteer.shiftboardId, ROLE]
    );
    return (rows as unknown[]).length === 1;
  };

  test("only an Admin changes which roles a position gives", async ({
    page,
    request,
  }) => {
    const patch = (grantRoleIds: number[], who: number) =>
      request.patch(positionUrl, {
        data: body(grantRoleIds),
        headers: as(who),
      });

    expect((await patch([ROLE], editor.shiftboardId)).status()).toBe(403);
    expect(
      (
        await patch([ROLE_SUPER_ADMIN_ID], ADMIN_VOLUNTEER.shiftboardId)
      ).status()
    ).toBe(400);
    expect((await patch([ROLE], ADMIN_VOLUNTEER.shiftboardId)).status()).toBe(
      200
    );
    // the editor can still save the rest of the position
    expect((await patch([ROLE], editor.shiftboardId)).status()).toBe(200);
    expect((await patch([], editor.shiftboardId)).status()).toBe(403);
    const saved = await (
      await request.get(positionUrl, { headers: admin() })
    ).json();
    expect(saved.grantRoleIds).toEqual([ROLE]);

    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/shifts/positions/update/${FUTURE_SHIFT.positionTypeId}`);
    await expect(
      page.getByRole("combobox", { name: /Roles given when assigned/ })
    ).toContainText("E2E Area Lead");
  });

  test("signing up gives the role, and it outlasts the shift", async ({
    request,
  }) => {
    const slot = `/api/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`;
    const data = JSON.stringify({
      shiftboardId: volunteer.shiftboardId,
      timePositionId: FUTURE_SHIFT.timePositionId,
    });
    const signUp = async () =>
      expect(
        (
          await request.post(slot, {
            data,
            headers: as(volunteer.shiftboardId),
          })
        ).status()
      ).toBe(201);

    expect(await holds()).toBe(false);
    await signUp();
    expect(await holds()).toBe(true);

    expect((await request.delete(slot, { data, headers: admin() })).ok()).toBe(
      true
    );
    expect(await holds()).toBe(true);

    // taken off the role list on purpose; a new assignment gives it again
    expect(
      (
        await request.delete(`/api/roles/${ROLE}/volunteers`, {
          data: JSON.stringify({ shiftboardId: volunteer.shiftboardId }),
          headers: admin(),
        })
      ).ok()
    ).toBe(true);
    expect(await holds()).toBe(false);
    await signUp();
    expect(await holds()).toBe(true);
  });
});
