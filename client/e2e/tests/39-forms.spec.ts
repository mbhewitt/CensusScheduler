import { test, expect } from "@playwright/test";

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
  ROLE_ADMIN_ID,
  signInAs,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";

// #844: yearly forms authored in the app. Draft → publish; volunteers answer
// while it's open; FormEditor edits and sees the answers (no Admin needed).
const ROLE_FORM_EDITOR_ID = 2000044;
const SLUG = "e2e-vis";
const editor = makeTestVolunteer({
  shiftboardId: 9_000_520,
  playaName: "E2E Form Editor",
  worldName: "Form Editor",
  email: "e2e-form-editor@test.local",
  passcode: "5200",
});
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_521,
  playaName: "E2E Form Filler",
  worldName: "Form Filler",
  email: "e2e-form-filler@test.local",
  passcode: "5210",
});
const as = (id: number) => ({ Cookie: buildSessionCookieHeader(id) });
const QUESTIONS = [
  {
    id: "plans",
    label: "Plans",
    options: ["Yes", "No"],
    other: true,
    required: true,
    type: "choice",
  },
  {
    id: "roles",
    label: "Roles",
    options: ["Gate", "Lab", ""],
    type: "checkboxes",
  },
  { id: "rank", label: "Rank", options: ["A", "B", "C"], type: "ranking" },
  { id: "note", label: "Join the list", type: "info" },
  { id: "else", label: "Anything else", type: "textarea" },
];
const cleanup = async () => {
  const db = getPool();
  await db.execute(
    "DELETE r FROM op_form_responses r JOIN op_forms f USING (form_id) WHERE f.slug = ?",
    [SLUG]
  );
  await db.execute(
    "DELETE d FROM op_form_decisions d JOIN op_forms f USING (form_id) WHERE f.slug = ?",
    [SLUG]
  );
  await db.execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
  await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
    volunteer.email,
  ]);
};

test.describe("Yearly forms (#844)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    for (const v of [editor, volunteer]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(editor.shiftboardId, ROLE_FORM_EDITOR_ID);
  });

  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  test("draft → publish → answer → admin sees it", async ({ request }) => {
    const create = (who: number, year: number) =>
      request.post("/api/forms", {
        data: JSON.stringify({ slug: SLUG, title: "E2E VIS", year }),
        headers: as(who),
      });
    expect((await create(volunteer.shiftboardId, 2098)).status()).toBe(403);
    const made = await create(editor.shiftboardId, 2098);
    expect(made.status()).toBe(201);
    const { formId } = await made.json();
    expect((await create(editor.shiftboardId, 2098)).status()).toBe(409);

    const patch = (body: object, who = editor.shiftboardId) =>
      request.patch(`/api/forms/${formId}`, {
        data: JSON.stringify(body),
        headers: as(who),
      });
    expect(
      (
        await patch({
          questions: [
            { id: "x", label: "One", options: ["a"], type: "choice" },
          ],
        })
      ).status()
    ).toBe(400);
    expect(
      (await patch({ questions: QUESTIONS }, volunteer.shiftboardId)).status()
    ).toBe(403);
    expect((await patch({ questions: QUESTIONS })).status()).toBe(200);

    // a draft is hidden from volunteers, visible to the editor (the review)
    const get = (who: number) =>
      request.get(`/api/forms/${formId}`, { headers: as(who) });
    expect((await get(volunteer.shiftboardId)).status()).toBe(404);
    const draft = await (await get(editor.shiftboardId)).json();
    expect(draft.form.questions[1].options).toEqual(["Gate", "Lab"]); // blank choice dropped
    const open = async () =>
      (
        await (
          await request.get("/api/forms", {
            headers: as(volunteer.shiftboardId),
          })
        ).json()
      ).find((f: { formId: number }) => f.formId === formId);
    expect(await open()).toBeUndefined();

    expect((await patch({ status: "published" })).status()).toBe(200);
    expect((await open())?.submittedAt).toBeNull();

    const put = (answers: object) =>
      request.put(`/api/forms/${formId}`, {
        data: JSON.stringify({ answers }),
        headers: as(volunteer.shiftboardId),
      });
    expect((await put({ roles: ["Gate"] })).status()).toBe(400); // required
    expect((await put({ plans: "Maybe" })).status()).toBe(400); // not a choice
    const saved = await put({
      else: "  hi  ",
      plans: "Other: if I get a ticket",
      rank: ["C", "A", "Nope", "B"],
      roles: ["Gate", "Bogus"],
    });
    expect(saved.status()).toBe(200);
    expect((await saved.json()).answers).toEqual({
      else: "hi",
      plans: "Other: if I get a ticket",
      rank: ["C", "A", "B"],
      roles: ["Gate"],
    });
    expect((await open())?.submittedAt).toBeTruthy();

    const answers = (who: number) =>
      request.get(`/api/forms/${formId}/responses`, { headers: as(who) });
    expect((await answers(volunteer.shiftboardId)).status()).toBe(403);
    const rows = await (await answers(editor.shiftboardId)).json();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      playaName: volunteer.playaName,
      shiftboardId: volunteer.shiftboardId,
    });

    // closed: no more changes
    expect((await patch({ closesAt: "2000-01-01 00:00" })).status()).toBe(200);
    expect((await put({ plans: "Yes" })).status()).toBe(409);
    expect(await open()).toBeUndefined();

    // next year's draft starts from this year's questions
    const next = await create(editor.shiftboardId, 2099);
    const copy = await (
      await request.get(`/api/forms/${(await next.json()).formId}`, {
        headers: as(editor.shiftboardId),
      })
    ).json();
    expect(copy.form.status).toBe("draft");
    expect(copy.form.questions.map((q: { id: string }) => q.id)).toEqual(
      QUESTIONS.map((q) => q.id)
    );
  });

  test("volunteer fills it in from the checklist", async ({
    page,
    request,
  }) => {
    const made = await request.post("/api/forms", {
      data: JSON.stringify({
        slug: SLUG,
        title: "E2E Checklist Form",
        year: 2097,
      }),
      headers: as(editor.shiftboardId),
    });
    const { formId } = await made.json();
    await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({ questions: QUESTIONS, status: "published" }),
      headers: as(editor.shiftboardId),
    });

    await signInAs(page, volunteer);
    await page
      .getByRole("link", { name: "Fill in E2E Checklist Form" })
      .click();
    await page.waitForURL(`**/forms/${formId}`);
    await page.getByRole("radio", { name: "Other:" }).check();
    await page.getByRole("textbox", { name: "Plans: other" }).fill("depends");
    await page.getByRole("checkbox", { name: "Lab" }).check();
    await page.getByRole("button", { name: "Move B up" }).click();
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(
      page.getByText("Thanks, your answers are saved.")
    ).toBeVisible();

    const [rows] = await getPool().query(
      "SELECT answers FROM op_form_responses WHERE form_id = ? AND shiftboard_id = ?",
      [formId, volunteer.shiftboardId]
    );
    const saved = (rows as { answers: string }[])[0].answers;
    expect(JSON.parse(saved)).toEqual({
      plans: "Other: depends",
      rank: ["B", "A", "C"],
      roles: ["Lab"],
    });
  });

  test("invite-only: the invite role shows it and emails once; hidden wins", async ({
    request,
  }) => {
    const INVITE_ROLE_ID = 9_000_522;
    const HIDE_ROLE_ID = 9_000_523;
    await insertRole(INVITE_ROLE_ID, "E2E Camping Invite");
    await insertRole(HIDE_ROLE_ID, "E2E No Camping");
    await assignRole(editor.shiftboardId, ROLE_ADMIN_ID); // to grant roles
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Camping", year: 2096 }),
      headers: as(editor.shiftboardId),
    });
    const { formId } = await made.json();
    const patched = await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({
        hiddenRoleIds: [9_000_524, HIDE_ROLE_ID],
        inviteRoleIds: [9_000_525, INVITE_ROLE_ID],
        questions: QUESTIONS,
        status: "published",
      }),
      headers: as(editor.shiftboardId),
    });
    expect(patched.status()).toBe(200);

    const listed = async () =>
      (
        await (
          await request.get("/api/forms", {
            headers: as(volunteer.shiftboardId),
          })
        ).json()
      ).some((f: { formId: number }) => f.formId === formId);
    const get = () =>
      request.get(`/api/forms/${formId}`, {
        headers: as(volunteer.shiftboardId),
      });
    const invites = async () => {
      const [rows] = await getPool().query(
        "SELECT COUNT(*) AS n FROM op_email_queue WHERE category = ? AND `to` = ?",
        [`form-invite:${formId}`, volunteer.email]
      );
      return Number((rows as { n: number }[])[0].n);
    };
    expect(await listed()).toBe(false);
    expect((await get()).status()).toBe(404);

    const invite = () =>
      request.post(`/api/roles/${INVITE_ROLE_ID}/volunteers`, {
        data: JSON.stringify({ shiftboardId: volunteer.shiftboardId }),
        headers: as(editor.shiftboardId),
      });
    expect((await invite()).status()).toBe(201);
    expect(await listed()).toBe(true);
    expect((await get()).status()).toBe(200);
    expect(await invites()).toBe(1);
    await invite(); // again: no second email
    expect(await invites()).toBe(1);

    await assignRole(volunteer.shiftboardId, HIDE_ROLE_ID);
    expect(await listed()).toBe(false);
    expect((await get()).status()).toBe(404);
  });

  test("decisions: swap the camp role, email positive choices once", async ({
    request,
  }) => {
    const LAB_ROLE_ID = 9_000_526;
    const CC_ROLE_ID = 9_000_527;
    await insertRole(LAB_ROLE_ID, "E2E Lab Camp");
    await insertRole(CC_ROLE_ID, "E2E CC Camp");
    const editorH = as(editor.shiftboardId);
    const made = await request.post("/api/forms", {
      data: JSON.stringify({
        slug: SLUG,
        title: "E2E Camping Decide",
        year: 2095,
      }),
      headers: editorH,
    });
    const { formId } = await made.json();
    const camp = {
      key: "camp",
      label: "Camp",
      options: [
        {
          capacity: 1,
          email: true,
          label: "Census Lab",
          roleId: LAB_ROLE_ID,
          value: "lab",
        },
        {
          email: true,
          label: "Counter Culture",
          roleId: CC_ROLE_ID,
          value: "cc",
        },
        { label: "Not this year", value: "no" },
      ],
    };
    const patch = (body: object) =>
      request.patch(`/api/forms/${formId}`, {
        data: JSON.stringify(body),
        headers: editorH,
      });
    expect(
      (
        await patch({ decisions: [{ ...camp, options: [camp.options[0]] }] })
      ).status()
    ).toBe(400);
    expect(
      (
        await patch({
          decisions: [camp],
          questions: QUESTIONS,
          status: "published",
        })
      ).status()
    ).toBe(200);

    const decide = (value: string | null, who = editor.shiftboardId) =>
      request.put(`/api/forms/${formId}/decisions`, {
        data: JSON.stringify({
          key: "camp",
          shiftboardId: volunteer.shiftboardId,
          value,
        }),
        headers: as(who),
      });
    expect((await decide("lab")).status()).toBe(404); // hasn't answered yet
    await request.put(`/api/forms/${formId}`, {
      data: JSON.stringify({ answers: { plans: "Yes" } }),
      headers: as(volunteer.shiftboardId),
    });
    expect((await decide("lab", volunteer.shiftboardId)).status()).toBe(403);

    const db = getPool();
    const holds = async (roleId: number) => {
      const [rows] = await db.query(
        "SELECT 1 FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ? AND remove_role = false",
        [volunteer.shiftboardId, roleId]
      );
      return (rows as unknown[]).length > 0;
    };
    const emails = async () => {
      const [rows] = await db.query(
        "SELECT category FROM op_email_queue WHERE category LIKE ? AND `to` = ? ORDER BY id",
        [`form-decision:${formId}:%`, volunteer.email]
      );
      return (rows as { category: string }[]).map((r) =>
        r.category.split(":").pop()
      );
    };

    expect((await decide("lab")).status()).toBe(200);
    expect([await holds(LAB_ROLE_ID), await holds(CC_ROLE_ID)]).toEqual([
      true,
      false,
    ]);
    expect((await decide("cc")).status()).toBe(200);
    expect([await holds(LAB_ROLE_ID), await holds(CC_ROLE_ID)]).toEqual([
      false,
      true,
    ]);
    expect((await decide("no")).status()).toBe(200);
    expect([await holds(LAB_ROLE_ID), await holds(CC_ROLE_ID)]).toEqual([
      false,
      false,
    ]);
    expect((await decide("lab")).status()).toBe(200);
    expect(await emails()).toEqual(["lab", "cc"]); // no email for "no", lab only once

    const rows = await (
      await request.get(`/api/forms/${formId}/responses`, { headers: editorH })
    ).json();
    expect(rows[0].decisions).toEqual({ camp: "lab" });
    const [hist] = await db.query(
      "SELECT value, changed_by FROM op_form_decisions FOR SYSTEM_TIME ALL WHERE form_id = ?",
      [formId]
    );
    expect(hist).toHaveLength(4);
    expect(
      (hist as { changed_by: number }[]).every(
        (h) => h.changed_by === editor.shiftboardId
      )
    ).toBe(true);
  });

  test("branching: only-show-if questions are skipped when hidden", async ({
    page,
    request,
  }) => {
    const editorH = as(editor.shiftboardId);
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Branching", year: 2094 }),
      headers: editorH,
    });
    const { formId } = await made.json();
    const kind = {
      id: "kind",
      label: "Kind",
      options: ["Tent", "RV"],
      required: true,
      type: "choice",
    };
    const tent = {
      id: "tent",
      label: "Tent size",
      required: true,
      showIf: { equals: "Tent", id: "kind" },
      type: "text",
    };
    const size = {
      id: "size",
      label: "Shade too?",
      required: true,
      showIf: { equals: "Yes", id: "tentshade" },
      type: "text",
    };
    const shade = {
      id: "tentshade",
      label: "Shade?",
      showIf: { equals: "Tent", id: "kind" },
      type: "yesno",
    };
    const patch = (body: object) =>
      request.patch(`/api/forms/${formId}`, {
        data: JSON.stringify(body),
        headers: editorH,
      });
    // must point at an earlier question's choice
    expect((await patch({ questions: [tent, kind] })).status()).toBe(400);
    expect(
      (
        await patch({
          questions: [
            kind,
            { ...tent, showIf: { equals: "Boat", id: "kind" } },
          ],
        })
      ).status()
    ).toBe(400);
    expect(
      (
        await patch({
          questions: [kind, tent, shade, size],
          status: "published",
        })
      ).status()
    ).toBe(200);

    const answer = (answers: object) =>
      request.put(`/api/forms/${formId}`, {
        data: JSON.stringify({ answers }),
        headers: as(volunteer.shiftboardId),
      });
    expect((await answer({ kind: "Tent" })).status()).toBe(400); // tent is required when shown
    // RV: tent questions hidden, so not required and not saved, nor their children
    expect(
      (
        await answer({
          kind: "RV",
          size: "big",
          tent: "10x10",
          tentshade: "Yes",
        })
      ).status()
    ).toBe(200);
    const [rows] = await getPool().query(
      "SELECT answers FROM op_form_responses WHERE form_id = ? AND shiftboard_id = ?",
      [formId, volunteer.shiftboardId]
    );
    const saved = (rows as { answers: string }[])[0].answers;
    expect(typeof saved === "string" ? JSON.parse(saved) : saved).toEqual({
      kind: "RV",
    });

    await signInAs(page, volunteer);
    await page.goto(`/forms/${formId}`);
    await expect(page.getByLabel("Tent size")).toHaveCount(0);
    await page.getByLabel("Tent", { exact: true }).check();
    await expect(page.getByLabel("Tent size")).toBeVisible();
  });

  test("a question hidden from a role isn't shown, asked for or saved", async ({
    page,
    request,
  }) => {
    const HIDE_ROLE_ID = 9_000_528;
    await insertRole(HIDE_ROLE_ID, "E2E No Camping Question");
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Hidden", year: 2092 }),
      headers: as(editor.shiftboardId),
    });
    const { formId } = await made.json();
    const patch = (body: object) =>
      request.patch(`/api/forms/${formId}`, {
        data: JSON.stringify(body),
        headers: as(editor.shiftboardId),
      });
    const camping = {
      id: "camping",
      label: "Camp with us?",
      required: true,
      type: "yesno",
    };
    const size = {
      id: "size",
      label: "Tent size",
      required: true,
      showIf: { equals: "Yes", id: "camping" },
      type: "text",
    };
    const notes = { id: "notes", label: "Notes", type: "text" };
    expect(
      (
        await patch({ questions: [{ ...camping, hiddenRoleIds: ["x"] }] })
      ).status()
    ).toBe(400);
    expect((await patch({ questions: [camping, size, notes] })).status()).toBe(
      200
    );

    // the editor picks the role on the question itself
    await signInAs(page, editor);
    await page.goto(`/forms/${formId}/edit`);
    await page
      .locator(".MuiCard-root")
      .filter({ has: page.getByLabel("Question 1") })
      .getByRole("combobox", { name: "Hidden from roles" })
      .click();
    await page.getByRole("option", { name: "E2E No Camping Question" }).click();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { exact: true, name: "Save" }).click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    expect((await patch({ status: "published" })).status()).toBe(200);

    const answer = (answers: object) =>
      request.put(`/api/forms/${formId}`, {
        data: JSON.stringify({ answers }),
        headers: as(volunteer.shiftboardId),
      });
    expect((await answer({ notes: "hi" })).status()).toBe(400); // still asked of everyone else

    await assignRole(volunteer.shiftboardId, HIDE_ROLE_ID);
    await page.context().clearCookies();
    await signInAs(page, volunteer);
    await page.goto(`/forms/${formId}`);
    await page.getByRole("textbox", { name: "Notes" }).fill("hi");
    await expect(page.getByText("Camp with us?")).toHaveCount(0);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(
      page.getByText("Thanks, your answers are saved.")
    ).toBeVisible();
    // an answer sent anyway isn't kept, nor one that depends on it
    const sent = await answer({ camping: "Yes", notes: "hi", size: "10x10" });
    expect((await sent.json()).answers).toEqual({ notes: "hi" });
  });

  test("answers show the involvement score (#771)", async ({ request }) => {
    const db = getPool();
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Score", year: 2093 }),
      headers: as(editor.shiftboardId),
    });
    const { formId } = await made.json();
    await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({ questions: QUESTIONS, status: "published" }),
      headers: as(editor.shiftboardId),
    });
    await request.put(`/api/forms/${formId}`, {
      data: JSON.stringify({ answers: { plans: "Yes" } }),
      headers: as(volunteer.shiftboardId),
    });
    // [burn_year, csp, hours, lead, category, off_playa, canceled, checked_in, score]
    const rows: [
      number,
      number,
      number,
      number,
      string,
      number,
      number,
      number,
      number | null,
    ][] = [
      [2093, 4, 4, 1, "Gate Sampling", 0, 0, 1, 4], // 4 × 2 × 1.5 × 1.25 = 15
      [2092, 0, 1, 0, "Meeting", 1, 0, 1, null], // off-playa 0.25
      [2093, 0, 2, 0, "Lab", 0, 0, 1, null], // hours / 4 = 0.5
      [2091, 3, 3, 0, "Lab", 0, 0, 0, null], // no-show −1 × 0.5
      [2087, 2, 2, 0, "Lab", 0, 1, 0, null], // canceled: CSP 2 × 0.1
      [2094, 9, 9, 0, "Lab", 0, 0, 1, null], // after the form's year: ignored
    ];
    for (const [
      i,
      [y, csp, hours, lead, cat, off, canc, inn, score],
    ] of rows.entries())
      await db.execute(
        `INSERT INTO op_shift_history (source, source_id, burn_year, shiftboard_id,
          date, start_time, hours, shift_category, shift_name, shift_key, is_lead,
          off_playa, csp, canceled, checked_in, score)
        VALUES ('app', ?, ?, ?, ?, ?, ?, ?, 'E2E', 'e2e', ?, ?, ?, ?, ?, ?)`,
        [
          i + 1,
          y,
          volunteer.shiftboardId,
          `${y}-08-30`,
          `${y}-08-30 10:00:00`,
          hours,
          cat,
          lead,
          off,
          csp,
          canc,
          inn,
          score,
        ]
      );
    try {
      const got = await (
        await request.get(`/api/forms/${formId}/responses`, {
          headers: as(editor.shiftboardId),
        })
      ).json();
      expect(got[0].score).toBe(Math.round(16 * (15 + 0.25 + 0.5 - 0.5 + 0.2))); // 247
    } finally {
      await db.execute("DELETE FROM op_shift_history WHERE shiftboard_id = ?", [
        volunteer.shiftboardId,
      ]);
    }
  });
});
