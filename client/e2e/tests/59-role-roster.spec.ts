import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #588: the roles-on-login roster has a super-admin screen.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_588,
  playaName: "E2E Rostered",
  worldName: "Ros Tered",
  email: "e2e-rostered@test.local",
  passcode: "5880",
});
const ROLE_ID = 9_000_588;
const ROLE = "E2E Roster Role";
const UNUSED = "e2e-not-here-yet@test.local";
const admin = () => ({
  cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
});
const rows = async () =>
  (
    await getPool().query(
      "SELECT email, changed_by FROM op_role_grant_roster WHERE role_id = ? ORDER BY email",
      [ROLE_ID]
    )
  )[0] as { changed_by: number; email: string }[];
const clear = () =>
  getPool().execute("DELETE FROM op_role_grant_roster WHERE role_id = ?", [
    ROLE_ID,
  ]);

test.describe.serial("role roster (#588)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clear();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertRole(ROLE_ID, ROLE);
  });

  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("API: super admin only", async ({ request }) => {
    const headers = {
      cookie: buildSessionCookieHeader(volunteer.shiftboardId),
    };
    const data = JSON.stringify({ email: UNUSED, roleId: ROLE_ID });
    for (const method of ["GET", "POST", "DELETE"]) {
      const res = await request.fetch("/api/role-roster", {
        data: method === "GET" ? undefined : data,
        headers,
        method,
      });
      expect(res.status(), method).toBe(403);
    }
    expect(await rows()).toEqual([]);
  });

  test("API: add, list, remove; bad input refused", async ({ request }) => {
    const send = async (method: string, email: string, roleId: number) =>
      (
        await request.fetch("/api/role-roster", {
          data: JSON.stringify({ email, roleId }),
          headers: admin(),
          method,
        })
      ).status();
    const entry = async () =>
      (
        await (
          await request.get("/api/role-roster", { headers: admin() })
        ).json()
      ).find((e: { roleId: number }) => e.roleId === ROLE_ID);

    expect(await send("POST", "not an address", ROLE_ID)).toBe(400);
    expect(await send("POST", UNUSED, 123_456_789)).toBe(400);
    expect(await send("POST", UNUSED, ROLE_SUPER_ADMIN_ID)).toBe(400);

    const mixed = ` ${volunteer.email.toUpperCase()} `;
    expect(await send("POST", mixed, ROLE_ID)).toBe(201);
    expect(await send("POST", mixed, ROLE_ID)).toBe(201); // already there
    expect(await rows()).toEqual([
      { changed_by: ADMIN_VOLUNTEER.shiftboardId, email: volunteer.email },
    ]);
    expect(await entry()).toMatchObject({
      email: volunteer.email,
      hasAccount: true,
      hasRole: false,
      roleName: ROLE,
    });
    await assignRole(volunteer.shiftboardId, ROLE_ID);
    expect(await entry()).toMatchObject({ hasRole: true });

    expect(await send("DELETE", volunteer.email, ROLE_ID)).toBe(200);
    expect(await rows()).toEqual([]);
  });

  test("UI: add and remove an entry", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/role-roster");
    await page.getByLabel("Email").fill(UNUSED);
    await page.getByRole("combobox", { name: "Role" }).click();
    await page.getByRole("option", { name: ROLE }).click();
    await page.getByRole("button", { name: "Add" }).click();
    await expect(page.getByText(`${UNUSED}: ${ROLE}`)).toBeVisible();
    await expect(page.getByText("Has not signed in yet").first()).toBeVisible();

    page.on("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: `Remove ${ROLE} for ${UNUSED}` })
      .click();
    await expect(page.getByText(`${UNUSED}: ${ROLE}`)).toHaveCount(0);
    expect(await rows()).toEqual([]);
  });
});
