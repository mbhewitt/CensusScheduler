import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";

// #852: the role list is for Admins (and the form editors, who pick a form's
// roles), not for every signed-in volunteer.
const viewer = makeTestVolunteer({ shiftboardId: 9_060_001 });
const editor = makeTestVolunteer({ shiftboardId: 9_060_002 });
const admin = makeTestVolunteer({ shiftboardId: 9_060_003 });
const ROLE_FORM_EDITOR_ID = 2000044;

const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });

test.describe("who may read the role list (#852)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [viewer, editor, admin]) await insertVolunteer(v);
    await assignRole(editor.shiftboardId, ROLE_FORM_EDITOR_ID);
    await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("Admins and form editors read roles, others don't", async ({
    request,
  }) => {
    const status = async (path: string, id: number) =>
      (await request.get(path, { headers: as(id) })).status();
    for (const path of ["/api/roles", `/api/roles/${ROLE_ADMIN_ID}`]) {
      expect(await status(path, viewer.shiftboardId), path).toBe(403);
      expect(await status(path, editor.shiftboardId), path).toBe(200);
      expect(await status(path, admin.shiftboardId), path).toBe(200);
    }
  });

  test("every volunteer still reads the Behavioral Standards role", async ({
    request,
  }) => {
    const res = await request.get(
      `/api/roles/${ROLE_BEHAVIORAL_STANDARDS_ID}`,
      { headers: as(viewer.shiftboardId) }
    );
    expect(res.status()).toBe(200);
    expect((await res.json()).id).toBe(ROLE_BEHAVIORAL_STANDARDS_ID);
  });

  test("a volunteer's own info page asks for no role list", async ({
    context,
    page,
  }) => {
    await context.addCookies([
      {
        name: "census-session",
        value: buildSessionCookieValue(viewer.shiftboardId),
        domain: "localhost",
        path: "/",
      },
    ]);
    const asked: string[] = [];
    page.on("request", (r) => {
      if (new URL(r.url()).pathname === "/api/roles") asked.push(r.url());
    });
    await page.goto(`/volunteers/${viewer.shiftboardId}/info`);
    await page.waitForLoadState("networkidle");
    expect(asked).toEqual([]);
  });
});
