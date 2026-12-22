import { expect, type Page, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// P39 (UX-08, UX-09): typed work isn't lost to a stray tap or a menu click.
const SLUG = "e2e-keep-work";

// Answers the browser's own "leave this page?" boxes and keeps what they asked.
const watchConfirms = (page: Page) => {
  const asked: string[] = [];
  page.on("dialog", async (d) => {
    asked.push(d.message());
    await d.dismiss();
  });
  return asked;
};
const goHome = async (page: Page) => {
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { exact: true, name: "Home" }).click();
};

const cleanup = async () => {
  const db = getPool();
  await db.execute(
    "DELETE r FROM op_form_responses r JOIN op_forms f USING (form_id) WHERE f.slug = ?",
    [SLUG]
  );
  await db.execute("DELETE FROM op_forms WHERE slug = ?", [SLUG]);
};

test.describe("Typed work is kept", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(
      SHIFT_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  // the review dialogs keep a draft instead (spec 59); every other one asks
  test("typed dialog text survives Escape, an outside tap and the X", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    const edit = page.getByRole("button", { name: "Edit this shift" });
    const dialog = page.getByRole("dialog", { name: "Edit this shift" });
    const prompt = page.getByRole("dialog", { name: "Close without saving?" });
    const notes = page.getByLabel("Notes");
    const keep = async () => {
      await prompt.getByRole("button", { name: "Keep editing" }).click();
      await expect(prompt).toBeHidden();
      await expect(notes).toHaveValue("typed and not saved yet");
    };

    // nothing typed: closes at once
    await edit.click();
    await expect(notes).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(notes).toBeHidden();

    await edit.click();
    await notes.fill("typed and not saved yet");
    await page.keyboard.press("Escape");
    await keep();
    await page.mouse.click(5, 5); // outside tap
    await keep();
    await dialog.getByRole("button", { exact: true, name: "Close" }).click();
    await keep();

    await page.keyboard.press("Escape");
    await prompt.getByRole("button", { name: "Discard" }).click();
    await expect(notes).toBeHidden();

    // Cancel is a deliberate discard: no question
    await edit.click();
    await notes.fill("thrown away on purpose");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(notes).toBeHidden();
    await expect(prompt).toBeHidden();
  });

  test("the form editor and the form warn before unsaved work is left", async ({
    page,
    request,
  }) => {
    const headers = {
      Cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
    };
    const made = await request.post("/api/forms", {
      data: JSON.stringify({ slug: SLUG, title: "E2E Keep Work", year: 2096 }),
      headers,
    });
    expect(made.status()).toBe(201);
    const { formId } = await made.json();

    await signInAsBuiltinAdmin(page);
    const asked = watchConfirms(page);
    const title = page.getByLabel("Title");

    // opened and left untouched: no question
    await page.goto(`/forms/${formId}/edit`);
    await expect(title).toHaveValue("E2E Keep Work");
    await goHome(page);
    await page.waitForURL((url) => url.pathname === "/");
    expect(asked).toHaveLength(0);

    await page.goto(`/forms/${formId}/edit`);
    await title.fill("E2E Keep Work edited");
    await goHome(page);
    expect(asked).toHaveLength(1);
    await page.keyboard.press("Escape"); // shut the menu
    expect(page.url()).toContain(`/forms/${formId}/edit`);
    await expect(title).toHaveValue("E2E Keep Work edited");

    // saved: free to go, and Save is in reach without scrolling
    const save = page.getByRole("button", { exact: true, name: "Save" });
    await expect(save).toBeInViewport();
    await save.click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await goHome(page);
    await page.waitForURL((url) => url.pathname === "/");
    expect(asked).toHaveLength(1);

    // the person filling it in
    const published = await request.patch(`/api/forms/${formId}`, {
      data: JSON.stringify({
        questions: [{ id: "else", label: "Anything else", type: "textarea" }],
        status: "published",
      }),
      headers,
    });
    expect(published.status()).toBe(200);
    await page.context().clearCookies();
    await signInAs(page, SHIFT_VOLUNTEER);
    await page.goto(`/forms/${formId}`);
    const answer = page.getByRole("textbox", { name: "Anything else" });
    await answer.fill("a long answer");
    await goHome(page);
    expect(asked).toHaveLength(2);
    await page.keyboard.press("Escape");
    await expect(answer).toHaveValue("a long answer");
  });

  test("the shift setup editors warn only once something changed", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    const asked = watchConfirms(page);

    for (const path of [
      "/shifts/types/create",
      "/shifts/positions/create",
      `/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`,
    ]) {
      await page.goto(path);
      const name = page.getByRole("textbox", { name: "Name" }).first();
      await expect(name).toBeVisible();
      await goHome(page);
      await page.waitForURL((url) => url.pathname === "/");
    }
    expect(asked).toHaveLength(0);

    await page.goto("/shifts/types/create");
    await page
      .getByRole("textbox", { name: "Name" })
      .first()
      .fill("E2E never saved");
    await goHome(page);
    expect(asked).toHaveLength(1);
    expect(page.url()).toContain("/shifts/types/create");
  });
});
