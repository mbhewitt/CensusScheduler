import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";

// The fields each reader of a form gets.
const ROLE_FORM_EDITOR_ID = 2000044;
const RESULTS_ROLE_ID = 9_002_810;
const HIDE_ROLE_ID = 9_002_811;
const SLUG = "e2e-fields";
const person = (shiftboardId: number, playaName: string) =>
  makeTestVolunteer({ playaName, shiftboardId });
const editor = person(9_002_800, "E2E Fields Editor");
const filler = person(9_002_801, "E2E Fields Filler");
const reader = person(9_002_802, "E2E Fields Reader");
const as = (id: number) => ({ Cookie: buildSessionCookieHeader(id) });
const DECISIONS = [
  {
    key: "camp",
    label: "Camp",
    options: [
      { label: "Lab", roleId: RESULTS_ROLE_ID, value: "lab" },
      { label: "No", value: "no" },
    ],
  },
];
const cleanup = () =>
  getPool().execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);

test.describe("Form reading: fields by reader", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    for (const v of [editor, filler, reader]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertRole(RESULTS_ROLE_ID, "E2E Fields Results");
    await insertRole(HIDE_ROLE_ID, "E2E Fields Hidden");
    await assignRole(editor.shiftboardId, ROLE_FORM_EDITOR_ID);
    await assignRole(reader.shiftboardId, RESULTS_ROLE_ID);
  });
  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  test("each reader gets the fields they use", async ({
    request,
  }) => {
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Fields", year: 2093 }),
      headers: as(editor.shiftboardId),
    });
    const { formId } = await made.json();
    const patched = await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({
        decisions: DECISIONS,
        hiddenRoleIds: [HIDE_ROLE_ID],
        questions: [{ id: "a", label: "A", type: "text" }],
        resultsRoleIds: [RESULTS_ROLE_ID],
        status: "published",
      }),
      headers: as(editor.shiftboardId),
    });
    expect(patched.status()).toBe(200);

    const one = async (who: number) =>
      (
        await (
          await request.get(`/api/forms/${formId}`, { headers: as(who) })
        ).json()
      ).form;
    const listed = async (who: number) =>
      (
        await (await request.get("/api/forms", { headers: as(who) })).json()
      ).find((f: { formId: number }) => f.formId === formId);
    const none = {
      decisions: [],
      hiddenRoleIds: [],
      inviteRoleIds: [],
      resultsRoleIds: [],
    };
    for (const form of [
      await one(filler.shiftboardId),
      await listed(filler.shiftboardId),
    ]) {
      expect(form).toMatchObject({ ...none, title: "E2E Fields" });
      expect(form.questions).toHaveLength(1);
    }
    for (const who of [editor, reader]) {
      expect(await one(who.shiftboardId)).toMatchObject({
        decisions: DECISIONS,
        hiddenRoleIds: [HIDE_ROLE_ID],
        resultsRoleIds: [RESULTS_ROLE_ID],
      });
    }
  });
});
