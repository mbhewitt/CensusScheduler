import { expect, type Page, request, test } from "@playwright/test";

import {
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

// #440 addendum: help text edited in the app. Editors = Admin / ContentEditor.
const ROLE_CONTENT_EDITOR_ID = 2000047;
const ROLE_LEAD_ID = 2000052;
const person = (id: number, name: string) =>
  makeTestVolunteer({
    shiftboardId: id,
    playaName: `E2E Help${name}`,
    worldName: `Help ${name}`,
    email: `e2e-help-${name.toLowerCase()}@test.local`,
    passcode: String(id).slice(-4),
  });
const editor = person(9_000_730, "Writer");
const reader = person(9_000_731, "Reader");
const lead = person(9_000_732, "Lead");
const admin = person(9_000_733, "Admin");

// "account.profile" is for signed-in readers, the reset topic for admins
const SLUG = "help.account.profile.passcode";
const OTHER = "help.account.profile.details";
const ADMIN_SLUG = "help.account.passcode-reset.steps";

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

// a fresh context each time, so "signed out" really is
const get = async <T>(id: null | number, url: string) => {
  const context = await request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: id ? as(id) : {},
  });
  const res = await context.get(url);
  expect(res.ok()).toBe(true);
  const body = (await res.json()) as T;
  await context.dispose();
  return body;
};
interface IHelp {
  topics: { blocks: { html: string; slug: string }[] }[];
}
// what the reader is sent for one block; undefined = nothing at all
const helpBlock = async (id: null | number, topic: string, slug: string) =>
  (await get<IHelp>(id, `/api/help?topic=${topic}`)).topics
    .flatMap((t) => t.blocks)
    .find((b) => b.slug === slug)?.html;
const helpSlugs = async (id: null | number) =>
  Object.keys(await get<object>(id, "/api/content")).filter((slug) =>
    slug.startsWith("help.")
  );
const listed = async (slug: string) =>
  (
    await get<{ brokenLinks: string[]; slug: string; state: string }[]>(
      editor.shiftboardId,
      "/api/help-editing"
    )
  ).find((r) => r.slug === slug);

const openProfileHelp = async (page: Page) => {
  await page.goto("/#profile");
  await page.getByRole("button", { name: "Help for this window" }).click();
  return page.getByRole("dialog", { name: "Help: My profile" });
};

test.describe("editable help", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    // unsigned volunteers are sent to the standards page first
    for (const v of [editor, reader, lead, admin]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(editor.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    await assignRole(lead.shiftboardId, ROLE_LEAD_ID);
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
  });
  test.beforeEach(async () => {
    await clear();
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("non-editors are refused, get no help from the content list and see no Edit help", async ({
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

    await seedLive(SLUG, "<p>published words</p>", null);
    for (const id of [null, reader.shiftboardId, lead.shiftboardId]) {
      expect(await helpSlugs(id)).toEqual([]);
    }
    expect(await helpSlugs(editor.shiftboardId)).toEqual([SLUG]);

    await signInAs(page, reader);
    const help = await openProfileHelp(page);
    await expect(help.getByText("published words")).toBeVisible();
    await expect(help.getByRole("button", { name: "Edit help" })).toHaveCount(0);
    await expect(help.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(help.getByRole("button", { name: "History" })).toHaveCount(0);
  });

  test("an edited block reaches its audience through /api/help and nobody else", async ({
    request,
  }) => {
    const headers = as(editor.shiftboardId);
    for (const slug of [SLUG, ADMIN_SLUG]) {
      const put = await request.put(`/api/content/${slug}`, {
        data: JSON.stringify({ baseId: null, html: `<p>new ${slug}</p>` }),
        headers,
      });
      const published = await request.post(`/api/content/${slug}`, {
        data: JSON.stringify({ publish: (await put.json()).id }),
        headers,
      });
      expect(published.ok()).toBe(true);
    }

    const profile = (id: null | number) =>
      helpBlock(id, "account.profile", SLUG);
    expect(await profile(reader.shiftboardId)).toBe(`<p>new ${SLUG}</p>`);
    expect(await profile(null)).toBeUndefined();

    const reset = (id: null | number) =>
      helpBlock(id, "account.passcode-reset", ADMIN_SLUG);
    expect(await reset(admin.shiftboardId)).toBe(`<p>new ${ADMIN_SLUG}</p>`);
    for (const id of [null, reader.shiftboardId, lead.shiftboardId]) {
      expect(await reset(id)).toBeUndefined();
      // nor in the everything list that /help and print use
      expect(JSON.stringify(await get(id, "/api/help"))).not.toContain(
        `new ${ADMIN_SLUG}`
      );
    }
  });

  test("editor: Edit help in the window, draft, preview, publish, restore", async ({
    page,
  }) => {
    await seedLive(OTHER, "<p>Someone else's words</p>", null);
    const before = await rowsOf(OTHER);
    const seen = () =>
      helpBlock(reader.shiftboardId, "account.profile", SLUG);

    await signInAs(page, editor);
    const help = await openProfileHelp(page);
    await help.getByRole("button", { name: "Edit help" }).click();
    const block = help.locator(`[data-content-slug="${SLUG}"]`);
    await block.getByRole("button", { name: "Edit" }).click();
    const box = block.locator('[contenteditable="true"]');
    await box.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("Ask a Lab Host to reset your passcode.");
    // a stray tap outside keeps the window and the words
    await page.keyboard.press("Escape");
    await expect(box).toContainText("Ask a Lab Host");
    await block.getByRole("button", { name: "Save draft" }).click();
    await expect(block.getByText("not live yet")).toBeVisible();
    expect(await seen()).not.toContain("Ask a Lab Host");

    await block.getByRole("button", { name: "Review & publish" }).click();
    const review = page.getByRole("dialog", { name: "Review changes" });
    await review.getByRole("button", { name: "Preview" }).click();
    await expect(review.getByTestId("content-preview")).toHaveText(
      "Ask a Lab Host to reset your passcode."
    );
    await review.getByRole("button", { name: "Publish" }).click();
    await expect(review).toHaveCount(0);
    await help.getByRole("button", { name: "Done editing" }).click();
    await expect(
      help.getByText("Ask a Lab Host to reset your passcode.")
    ).toBeVisible();
    expect(await seen()).toContain("Ask a Lab Host");

    await help.getByRole("button", { name: "Edit help" }).click();
    await block.getByRole("button", { name: "History" }).click();
    const history = page.getByRole("dialog", { name: "Version history" });
    await expect(history.getByText("E2E HelpWriter").first()).toBeVisible();
    await history.getByRole("button", { name: /Built-in text/ }).click();
    await history.getByRole("button", { name: "Restore as draft" }).click();
    await review.getByRole("button", { name: "Publish" }).click();
    await expect(review).toHaveCount(0);
    expect(await seen()).not.toContain("Ask a Lab Host");

    // editing one version left the other byte for byte as it was
    expect(await rowsOf(OTHER)).toEqual(before);
  });

  test("changed built-in text: the person's words stay live until compared", async ({
    page,
    request,
  }) => {
    await seedLive(SLUG, "<p>Our own words</p>", "<p>an older release</p>");
    const state = async () => (await listed(SLUG))?.state;
    const seen = () =>
      helpBlock(reader.shiftboardId, "account.profile", SLUG);

    expect(await state()).toBe("builtin_changed");
    expect(await seen()).toBe("<p>Our own words</p>");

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
    expect(await state()).toBe("builtin_changed");

    await signInAs(page, editor);
    await page.goto("/help-editing");
    await page.getByRole("button", { name: /My profile: passcode/ }).click();
    await expect(page.getByTestId("published-text")).toContainText(
      "Our own words, fixed"
    );
    await expect(page.getByTestId("builtin-text")).toContainText("Passcode");
    await page.getByRole("button", { name: "I have compared them" }).click();
    await expect(page.getByTestId("builtin-text")).toHaveCount(0);
    expect(await state()).toBe("edited");
    expect(await seen()).toBe("<p>Our own words, fixed</p>");
  });

  test("preview as a reader: only the versions that reader would get", async ({
    page,
  }) => {
    await signInAs(page, editor);
    await page.goto("/help-editing");
    await page
      .getByRole("button", { name: /Sign in and sign out: pink-tablet/ })
      .click();
    const preview = page.getByTestId("reader-preview");
    await expect(preview.getByText("Signing out")).toBeVisible();
    await expect(
      preview.getByRole("heading", { name: "On a pink tablet" })
    ).toHaveCount(0);
    await preview.getByRole("checkbox", { name: "on a pink tablet" }).check();
    await expect(
      preview.getByRole("heading", { name: "On a pink tablet" })
    ).toBeVisible();
  });

  test("dead links are plain words to readers and listed for editors; stored HTML is cleaned on the way out", async () => {
    await seedLive(
      SLUG,
      '<p><a href="/help#removed.topic">old</a> <a href="#page=shifts">shifts</a><script>x()</script></p>',
      null
    );
    expect(
      await helpBlock(reader.shiftboardId, "account.profile", SLUG)
    ).toBe('<p>old <a href="#page=shifts">shifts</a></p>');
    expect((await listed(SLUG))?.brokenLinks).toEqual(["/help#removed.topic"]);
  });
});
