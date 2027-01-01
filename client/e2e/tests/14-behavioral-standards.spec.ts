import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  IDS,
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
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// Mew 2026-12-31: the Behavioral Standards Agreement is a standard form. The
// form gives the "Signed Behavioral Standards" role to whoever submits it.
const ROLE_FORM_EDITOR_ID = 2000044;
const SLUG = "e2e-standards";
const TITLE = "E2E Behavioral Standards Agreement";
const AGREE = "I have read this and will abide by it.";
const volunteer = makeTestVolunteer({
  shiftboardId: IDS.behavioralVolunteer,
  playaName: "E2E BehaviorVol",
  worldName: "Behavioral Tester",
  email: "e2e-behavior@test.local",
  passcode: "8888",
});
const editor = makeTestVolunteer({
  shiftboardId: 9_000_620,
  playaName: "E2E Standards Editor",
  worldName: "Standards Editor",
  email: "e2e-standards-editor@test.local",
  passcode: "6201",
});
const QUESTIONS = [
  {
    help: "First paragraph.\n\nSecond paragraph.",
    id: "purpose",
    label: "Purpose Statement",
    type: "info",
  },
  {
    id: "agree",
    label: "Acknowledgement",
    options: [AGREE],
    required: true,
    type: "checkboxes",
  },
];
const as = (id: number) => ({ Cookie: buildSessionCookieHeader(id) });

test.describe("Behavioral Standards form", () => {
  const clear = async () => {
    await getPool().execute(
      "DELETE r FROM op_form_responses r JOIN op_forms f USING (form_id) WHERE f.slug = ?",
      [SLUG]
    );
    await getPool().execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
  };
  test.beforeEach(async () => {
    await cleanupAllTestData();
    await clear();
    for (const v of [ADMIN_VOLUNTEER, editor, volunteer])
      await insertVolunteer(v);
    for (const v of [ADMIN_VOLUNTEER, editor])
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(editor.shiftboardId, ROLE_FORM_EDITOR_ID);
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  const publish = async (year = 2097) => {
    const [ins] = await getPool().execute(
      `INSERT INTO op_forms (slug, year, title, questions, status, grant_role_id)
      VALUES (?, ?, ?, ?, 'published', ?)`,
      [
        SLUG,
        year,
        TITLE,
        JSON.stringify(QUESTIONS),
        ROLE_BEHAVIORAL_STANDARDS_ID,
      ]
    );
    return (ins as { insertId: number }).insertId;
  };

  test("submitting gives the role; only an Admin picks which", async ({
    request,
  }) => {
    const formId = await publish();
    const mine = async () => {
      const res = await request.get("/api/forms", {
        headers: as(volunteer.shiftboardId),
      });
      return (await res.json()).find(
        (f: { formId: number }) => f.formId === formId
      );
    };
    const submit = (answers: object) =>
      request.put(`/api/forms/${formId}`, {
        data: JSON.stringify({ answers }),
        headers: as(volunteer.shiftboardId),
      });
    expect((await mine()).hasRole).toBe(false);
    expect((await submit({})).status()).toBe(400); // the box isn't ticked
    expect((await mine()).hasRole).toBe(false);
    expect((await submit({ agree: [AGREE] })).status()).toBe(200);
    expect((await mine()).hasRole).toBe(true);
    // signing again doesn't add the role twice
    expect((await submit({ agree: [AGREE] })).status()).toBe(200);
    const [rows] = await getPool().query(
      "SELECT 1 FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ?",
      [volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID]
    );
    expect(rows).toHaveLength(1);

    // next year's copy keeps the text and the role
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: TITLE, year: 2098 }),
      headers: as(editor.shiftboardId),
    });
    const next = (await made.json()).formId;
    const patch = (body: object, who: number) =>
      request.patch(`/api/forms/${next}`, {
        data: JSON.stringify(body),
        headers: as(who),
      });
    const role = { grantRoleId: ROLE_SUPER_ADMIN_ID };
    expect((await patch(role, editor.shiftboardId)).status()).toBe(403);
    // an editor can still save everything else, a single "I agree" box included
    const same = {
      grantRoleId: ROLE_BEHAVIORAL_STANDARDS_ID,
      questions: QUESTIONS,
    };
    expect((await patch(same, editor.shiftboardId)).status()).toBe(200);
    const admin = ADMIN_VOLUNTEER.shiftboardId;
    expect((await patch({ grantRoleId: 424242 }, admin)).status()).toBe(400);
    expect((await patch({ grantRoleId: null }, admin)).status()).toBe(200);
  });

  test("a tablet sends you to sign first, then lets you go", async ({
    page,
  }) => {
    test.skip(
      process.env.NEXT_PUBLIC_PIN_ENABLED === "false",
      "off-playa nobody is made to sign"
    );
    await publish(2096); // last year's, never closed
    const formId = await publish();
    await signInAs(page, volunteer);
    await page.goto("/shifts");
    await page.waitForURL(`**/forms/${formId}`);
    await expect(page.getByText("Second paragraph.")).toBeVisible();
    await page.getByLabel(AGREE).check();
    await page.getByRole("button", { name: "Submit" }).click();

    // back on the checklist, checked off, and free to move around
    const info = `**/volunteers/${volunteer.shiftboardId}/info`;
    await page.waitForURL(info);
    await page.getByText(/view \d+ completed item/i).click();
    await expect(page.getByText(TITLE).first()).toBeVisible();
    await page.goto("/shifts");
    await expect(page.getByRole("heading", { name: "Shifts" })).toBeVisible();
    await expect(page).toHaveURL(/\/shifts$/);

    // links to the old page still lead somewhere useful
    await page.goto(`/roles/behavioral-standards/${volunteer.shiftboardId}`);
    await page.waitForURL(info);
  });
});
