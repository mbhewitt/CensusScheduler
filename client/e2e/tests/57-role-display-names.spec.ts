import { expect, request, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteRole,
  getPool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import {
  ADMIN_VOLUNTEER,
  IDS,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #500 editable role display names, #472 admin-only role notes
const ROLE_ID = 9_000_560;
const VOLUNTEER = makeTestVolunteer({ shiftboardId: IDS.volunteer1 });

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: {
      Cookie: buildSessionCookieHeader(shiftboardId),
      "x-census-publish": "1",
    },
  });

interface Role {
  displayName: string;
  id: number;
  name: string;
  notes?: string;
}

test.describe("Role display names and notes (#500, #472)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await deleteRole(ROLE_ID);
    for (const v of [VOLUNTEER, ADMIN_VOLUNTEER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await insertRole(ROLE_ID, "E2ECamelCaseRole");
    await assignRole(VOLUNTEER.shiftboardId, ROLE_ID);
  });

  test.afterAll(async () => {
    await getPool().query(
      "UPDATE op_roles SET notes = NULL WHERE role_id = ?",
      [ROLE_BEHAVIORAL_STANDARDS_ID]
    );
    await deleteRole(ROLE_ID);
    await cleanupAllTestData();
    await closePool();
  });

  const roleFor = async (shiftboardId: number, id: number) => {
    const api = await as(shiftboardId);
    const list: Role[] = await (await api.get("/api/roles")).json();
    return list.find((r) => r.id === id)!;
  };

  test("an admin names and annotates a role; notes stay with admins", async () => {
    const admin = await as(ADMIN_VOLUNTEER.shiftboardId);
    const res = await admin.patch(`/api/roles/${ROLE_ID}`, {
      data: JSON.stringify({
        displayName: "Friendly Role",
        name: "E2ECamelCaseRole",
        notes: "Who gets it and why",
      }),
    });
    expect(res.status()).toBe(200);

    expect(
      await roleFor(ADMIN_VOLUNTEER.shiftboardId, ROLE_ID)
    ).toMatchObject({
      displayName: "Friendly Role",
      name: "E2ECamelCaseRole",
      notes: "Who gets it and why",
    });
    const seen = await roleFor(VOLUNTEER.shiftboardId, ROLE_ID);
    expect(seen.displayName).toBe("Friendly Role");
    expect(seen).not.toHaveProperty("notes");

    // the volunteer's account page shows the display name
    const me = await as(VOLUNTEER.shiftboardId);
    const account = await (
      await me.get(`/api/volunteers/${VOLUNTEER.shiftboardId}/account`)
    ).text();
    expect(account).toContain("Friendly Role");

    // a rename alone keeps both fields
    await admin.patch(`/api/roles/${ROLE_ID}`, {
      data: JSON.stringify({ name: "E2ECamelCaseRole" }),
    });
    expect(
      await roleFor(ADMIN_VOLUNTEER.shiftboardId, ROLE_ID)
    ).toMatchObject({ displayName: "Friendly Role" });
  });

  test("a built-in role takes notes but keeps its name", async () => {
    const admin = await as(ADMIN_VOLUNTEER.shiftboardId);
    const path = `/api/roles/${ROLE_BEHAVIORAL_STANDARDS_ID}`;
    const { name } = await roleFor(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    const patch = (data: object) =>
      admin.patch(path, { data: JSON.stringify(data) });

    expect((await patch({ name: "Renamed" })).status()).toBe(403);
    expect((await admin.delete(path)).status()).toBe(403);
    expect((await patch({ name, notes: "Signed form" })).status()).toBe(200);
    expect(
      await roleFor(
        ADMIN_VOLUNTEER.shiftboardId,
        ROLE_BEHAVIORAL_STANDARDS_ID
      )
    ).toMatchObject({ name, notes: "Signed form" });
  });

  test("over-long text is refused", async () => {
    const admin = await as(ADMIN_VOLUNTEER.shiftboardId);
    const res = await admin.patch(`/api/roles/${ROLE_ID}`, {
      data: JSON.stringify({
        displayName: "x".repeat(129),
        name: "E2ECamelCaseRole",
      }),
    });
    expect(res.status()).toBe(400);
  });
});
