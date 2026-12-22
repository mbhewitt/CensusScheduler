import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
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

// #440 addendum: help text edited in the app. Editors = Admin / ContentEditor.
const ROLE_CONTENT_EDITOR_ID = 2000047;
const editor = makeTestVolunteer({
  shiftboardId: 9_000_730,
  playaName: "E2E HelpWriter",
  worldName: "Help Writer",
  email: "e2e-help-writer@test.local",
  passcode: "7300",
});
const reader = makeTestVolunteer({
  shiftboardId: 9_000_731,
  playaName: "E2E HelpReader",
  worldName: "Help Reader",
  email: "e2e-help-reader@test.local",
  passcode: "7310",
});
const SLUG = "help.my-profile.security";
const OTHER = "help.my-profile.my-profile";
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const clear = () =>
  getPool().execute("DELETE FROM op_content WHERE slug LIKE 'help.%'");
const seedLive = (slug: string, html: string, base: null | string) =>
  getPool().execute(
    `INSERT INTO op_content (slug, html, base_html, is_draft, valid_from)
     VALUES (?, ?, ?, FALSE, NOW())`,
    [slug, html, base]
  );
const rowsOf = async (slug: string) =>
  (
    await getPool().query("SELECT * FROM op_content WHERE slug = ? ORDER BY id", [
      slug,
    ])
  )[0];

test.describe("editable help", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(editor);
    await insertVolunteer(reader);
    await assignRole(editor.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    // unsigned volunteers are sent to the standards page first
    for (const v of [editor, reader]) {
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
  });
  test.beforeEach(async () => {
    await clear();
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("non-editors are refused by the server and get no controls", async ({
    page,
    request,
  }) => {
    const headers = as(reader.shiftboardId);
    expect(
      (await request.get("/api/help-editing", { headers })).status()
    ).toBe(403);
    expect(
      (
        await request.put(`/api/content/${SLUG}`, {
          data: JSON.stringify({ baseId: null, html: "<p>mine</p>" }),
          headers,
        })
      ).status()
    ).toBe(403);
    for (const body of [{ publish: 1 }, { discard: 1 }, { reviewed: true }]) {
      expect(
        (
          await request.post(`/api/content/${SLUG}`, {
            data: JSON.stringify(body),
            headers,
          })
        ).status()
      ).toBe(403);
    }
    expect(await rowsOf(SLUG)).toEqual([]);

    await signInAs(page, reader);
    await page.goto("/#profile");
    await page.getByRole("button", { name: "Help: My profile" }).click();
    const help = page.getByRole("dialog", { name: "Help: My profile" });
    await expect(help).toBeVisible();
    await expect(help.locator(`[data-content-slug="${SLUG}"]`)).toBeVisible();
    await expect(help.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(help.getByRole("button", { name: "History" })).toHaveCount(0);
  });

  test("editor: draft, preview, publish, then restore the built-in text", async ({
    page,
    request,
  }) => {
    await seedLive(OTHER, "<p>Someone else's words</p>", null);
    const before = await rowsOf(OTHER);
    const live = async () =>
      (
        await (
          await request.get("/api/content", {
            headers: as(reader.shiftboardId),
          })
        ).json()
      )[SLUG];

    await signInAs(page, editor);
    await page.goto("/help-editing");
    await page.getByRole("textbox", { name: "Find a section" }).fill("security");
    await page.getByRole("button", { name: /My profile: Security/ }).click();
    const block = page.locator(`[data-content-slug="${SLUG}"]`);
    await block.getByRole("button", { name: "Edit" }).click();
    const box = block.locator('[contenteditable="true"]');
    await box.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Ask a Lab Host to reset your passcode.");
    await block.getByRole("button", { name: "Save draft" }).click();
    await expect(block.getByText("not live yet")).toBeVisible();
    expect(await live()).toBeUndefined();

    await block.getByRole("button", { name: "Review & publish" }).click();
    const review = page.getByRole("dialog", { name: "Review changes" });
    await review.getByRole("button", { name: "Preview" }).click();
    await expect(review.getByTestId("content-preview")).toHaveText(
      "Ask a Lab Host to reset your passcode."
    );
    await review.getByRole("button", { name: "Publish" }).click();
    await expect(review).toHaveCount(0);
    expect((await live()).html).toContain("Ask a Lab Host");

    await block.getByRole("button", { name: "History" }).click();
    const history = page.getByRole("dialog", { name: "Version history" });
    await expect(history.getByText("E2E HelpWriter").first()).toBeVisible();
    await history.getByRole("button", { name: /Built-in text/ }).click();
    await history.getByRole("button", { name: "Restore as draft" }).click();
    await review.getByRole("button", { name: "Publish" }).click();
    await expect(review).toHaveCount(0);
    expect((await live()).html).not.toContain("Ask a Lab Host");

    // editing one section left the other byte for byte as it was
    expect(await rowsOf(OTHER)).toEqual(before);
  });

  test("changed built-in text: the person's words stay live until compared", async ({
    page,
    request,
  }) => {
    await seedLive(SLUG, "<p>Our own words</p>", "<p>an older release</p>");
    const list = async () =>
      (
        (await (
          await request.get("/api/help-editing", {
            headers: as(editor.shiftboardId),
          })
        ).json()) as { slug: string; state: string }[]
      ).find((r) => r.slug === SLUG)?.state;
    const live = async () =>
      (
        await (
          await request.get("/api/content", {
            headers: as(reader.shiftboardId),
          })
        ).json()
      )[SLUG].html;

    expect(await list()).toBe("builtin_changed");
    expect(await live()).toBe("<p>Our own words</p>");

    // a later save does not quietly mark it dealt with
    const [seeded] = (await rowsOf(SLUG)) as { id: number }[];
    const put = await request.put(`/api/content/${SLUG}`, {
      data: JSON.stringify({
        baseId: seeded.id,
        html: "<p>Our own words, fixed</p>",
      }),
      headers: as(editor.shiftboardId),
    });
    await request.post(`/api/content/${SLUG}`, {
      data: JSON.stringify({ publish: (await put.json()).id }),
      headers: as(editor.shiftboardId),
    });
    expect(await list()).toBe("builtin_changed");

    await signInAs(page, editor);
    await page.goto("/help-editing");
    await page.getByRole("button", { name: /My profile: Security/ }).click();
    await expect(page.getByTestId("published-text")).toContainText(
      "Our own words, fixed"
    );
    await expect(page.getByTestId("builtin-text")).toContainText("Security");
    await page.getByRole("button", { name: "I have compared them" }).click();
    await expect(page.getByTestId("builtin-text")).toHaveCount(0);
    expect(await list()).toBe("edited");
    expect(await live()).toBe("<p>Our own words, fixed</p>");
  });

  test("dead links are plain words to readers and listed for editors; stored HTML is cleaned on the way out", async ({
    request,
  }) => {
    await seedLive(
      SLUG,
      '<p><a href="/help#removed.section">old</a> <a href="#page=shifts">shifts</a><script>x()</script></p>',
      null
    );
    const live = (
      await (
        await request.get("/api/content", {
          headers: as(reader.shiftboardId),
        })
      ).json()
    )[SLUG];
    expect(live.html).toBe('<p>old <a href="#page=shifts">shifts</a></p>');
    const rows = (await (
      await request.get("/api/help-editing", {
        headers: as(editor.shiftboardId),
      })
    ).json()) as { brokenLinks: string[]; slug: string }[];
    expect(rows.find((r) => r.slug === SLUG)?.brokenLinks).toEqual([
      "/help#removed.section",
    ]);
  });
});
