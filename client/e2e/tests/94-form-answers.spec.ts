import { readFile } from "fs/promises";

import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #1062 items 3 and 9: an editor removing a question never drops an answer,
// and a volunteer's form opened by someone else shows that volunteer's answers.
const SLUG = "e2e-answers";
const person = (shiftboardId: number, playaName: string) =>
  makeTestVolunteer({ playaName, shiftboardId });
const admin = person(9_002_860, "E2E Answers Admin");
const filler = person(9_002_861, "E2E Answers Filler");
const other = person(9_002_862, "E2E Answers Other");
const as = (id: number) => ({ Cookie: buildSessionCookieHeader(id) });
const KEEP = { id: "keep", label: "Kept question", type: "text" };
const GONE = { id: "gone", label: "Old question", type: "text" };

const cleanup = async () => {
  const db = getPool();
  await db.execute(
    "DELETE r FROM op_form_responses r JOIN op_forms f USING (form_id) WHERE f.slug = ?",
    [SLUG]
  );
  await db.execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
};
const stored = async (formId: number, who: number) => {
  const [rows] = await getPool().query(
    "SELECT answers FROM op_form_responses WHERE form_id = ? AND shiftboard_id = ?",
    [formId, who]
  );
  return JSON.parse((rows as { answers: string }[])[0]?.answers ?? "null");
};

test.describe("Form answers (#1062)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    for (const v of [admin, filler, other]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
  });
  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  test("removing a question keeps its answers, in the download too", async ({
    page,
    request,
  }) => {
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Removed", year: 2088 }),
      headers: as(admin.shiftboardId),
    });
    const { formId } = await made.json();
    const patch = (body: object) =>
      request.patch(`/api/forms/${formId}`, {
        data: JSON.stringify(body),
        headers: as(admin.shiftboardId),
      });
    const put = (answers: object) =>
      request.put(`/api/forms/${formId}`, {
        data: JSON.stringify({ answers }),
        headers: as(filler.shiftboardId),
      });
    await patch({ questions: [KEEP, GONE], status: "published" });
    await put({ gone: "old words", keep: "first" });
    expect((await patch({ questions: [KEEP] })).status()).toBe(200);
    // the volunteer saves again: their answer to the removed question stays,
    // and they can still change or clear what is on the form
    expect((await put({ keep: "second" })).status()).toBe(200);
    expect(await stored(formId, filler.shiftboardId)).toEqual({
      gone: "old words",
      keep: "second",
    });

    await signInAs(page, admin);
    await page.goto(`/forms/${formId}/answers`);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download CSV (1)" }).click(),
    ]);
    const csv = await readFile(await download.path(), "utf8");
    const [head, row] = csv.split("\n");
    expect(head).toContain('"Removed question: Old question"');
    expect(row).toContain('"old words"');
  });

  test("from someone's checklist their answers show, read only", async ({
    page,
    request,
  }) => {
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Theirs", year: 2087 }),
      headers: as(admin.shiftboardId),
    });
    const { formId } = await made.json();
    await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({
        questions: [
          KEEP,
          { id: "yn", label: "Coming?", type: "yesno" },
        ],
        status: "published",
      }),
      headers: as(admin.shiftboardId),
    });
    await request.put(`/api/forms/${formId}`, {
      data: JSON.stringify({ answers: { keep: "their words", yn: "Yes" } }),
      headers: as(filler.shiftboardId),
    });
    const theirs = `/api/forms/${formId}?for=${filler.shiftboardId}`;
    expect(
      (
        await request.get(theirs, { headers: as(other.shiftboardId) })
      ).status()
    ).toBe(403);
    // saving "for" someone else is refused: nobody's answers change
    expect(
      (
        await request.put(theirs, {
          data: JSON.stringify({ answers: { keep: "admin words" } }),
          headers: as(admin.shiftboardId),
        })
      ).status()
    ).toBe(403);
    expect(await stored(formId, admin.shiftboardId)).toBeNull();

    await signInAs(page, admin);
    await page.goto(`/volunteers/${filler.shiftboardId}/info`);
    // they have filled it in, so it sits under the completed items
    await page.getByRole("button", { name: /View \d+ completed item/ }).click();
    await page.getByRole("button", { name: /E2E Theirs/ }).click();
    await page.getByRole("link", { name: "See their answers" }).click();
    await page.waitForURL(`**/forms/${formId}?for=${filler.shiftboardId}`);
    await expect(
      page.getByText(`Answers from ${filler.playaName}`)
    ).toBeVisible();
    await expect(page.getByRole("textbox").first()).toHaveValue("their words");
    await expect(page.getByRole("textbox").first()).not.toBeEditable();
    await expect(page.getByRole("radio", { name: "Yes" })).toBeChecked();
    await expect(page.getByRole("radio", { name: "Yes" })).toBeDisabled();
    await expect(
      page.getByRole("button", { name: /Submit|Save changes/ })
    ).toHaveCount(0);
  });
});
