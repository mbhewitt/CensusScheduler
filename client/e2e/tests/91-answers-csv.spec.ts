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
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// Text cells in the downloaded answers are written as text.
const ROLE_FORM_EDITOR_ID = 2000044;
const SLUG = "e2e-csv";
const editor = makeTestVolunteer({
  playaName: "E2E Csv Editor",
  shiftboardId: 9_002_820,
});
const filler = makeTestVolunteer({
  playaName: "@E2E Csv Filler",
  shiftboardId: 9_002_821,
});
const as = (id: number) => ({ Cookie: buildSessionCookieHeader(id) });
const cleanup = async () => {
  const db = getPool();
  await db.execute(
    "DELETE r FROM op_form_responses r JOIN op_forms f USING (form_id) WHERE f.slug = ?",
    [SLUG]
  );
  await db.execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
};

test.describe("Answers download", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    for (const v of [editor, filler]) {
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

  test("text cells are written as text", async ({ page, request }) => {
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Csv", year: 2092 }),
      headers: as(editor.shiftboardId),
    });
    const { formId } = await made.json();
    const questions = ["eq", "plus", "minus", "plain"].map((id) => ({
      id,
      label: id === "eq" ? "=Question" : `Question ${id}`,
      type: "text",
    }));
    await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({ questions, status: "published" }),
      headers: as(editor.shiftboardId),
    });
    const put = await request.put(`/api/forms/${formId}`, {
      data: JSON.stringify({
        answers: {
          eq: '=HYPERLINK("x","y")',
          minus: "-2+3",
          plain: "a - b = c",
          plus: "+1",
        },
      }),
      headers: as(filler.shiftboardId),
    });
    expect(put.status()).toBe(200);

    await signInAs(page, editor);
    await page.goto(`/forms/${formId}/answers`);
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Download CSV (1)" }).click(),
    ]);
    const csv = await readFile(await download.path(), "utf8");
    expect(csv).toContain(`"'=HYPERLINK(""x"",""y"")"`);
    expect(csv).toContain(`"'-2+3"`);
    expect(csv).toContain(`"'+1"`);
    expect(csv).toContain(`"'=Question"`);
    expect(csv).toContain(`"'@E2E Csv Filler"`);
    expect(csv).toContain(`"a - b = c"`);
    // numbers stay numbers
    expect(csv).toContain(`"${filler.shiftboardId}"`);
  });
});
