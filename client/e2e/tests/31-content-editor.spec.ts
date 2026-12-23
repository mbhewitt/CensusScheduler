import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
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

// #795 / #873: editable app copy in op_content (SCD2); SuperAdmin or
// ContentEditor writes, as drafts that go live when published.
const ROLE_CONTENT_EDITOR_ID = 2000047;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_600,
  playaName: "E2E ContentReader",
  worldName: "Content Reader",
  email: "e2e-content@test.local",
  passcode: "6060",
});
const BUILTIN_ADMIN = 1;
const SLUG = "e2e.block";
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const clearContent = () =>
  getPool().execute(
    "DELETE FROM op_content WHERE slug LIKE 'e2e.%' OR slug = 'home.overview'"
  );

test.describe("editable content (#795)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clearContent();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
  });

  test.afterAll(async () => {
    await clearContent();
    await cleanupAllTestData();
    await closePool();
  });

  test("API: editors only, sanitized, drafts until published, conflict-checked", async ({
    request,
  }) => {
    const put = (id: number, baseId: number | null, html: string) =>
      request.put(`/api/content/${SLUG}`, {
        data: JSON.stringify({ baseId, html }),
        headers: as(id),
      });
    const post = (body: object) =>
      request.post(`/api/content/${SLUG}`, {
        data: JSON.stringify(body),
        headers: as(BUILTIN_ADMIN),
      });
    // an unlisted prefix is not public, so read it signed in
    const live = async () =>
      (
        await (
          await request.get("/api/content", { headers: as(BUILTIN_ADMIN) })
        ).json()
      )[SLUG];
    const history = async () =>
      (await (
        await request.get(`/api/content/${SLUG}`, {
          headers: as(BUILTIN_ADMIN),
        })
      ).json()) as {
        id: number;
        isCurrent: boolean;
        isDraft: boolean;
        publishedBy: string | null;
        savedAt: string;
      }[];

    // reads are public; writes and history need SuperAdmin or ContentEditor
    expect((await request.get("/api/content")).status()).toBe(200);
    expect((await put(volunteer.shiftboardId, null, "<p>x</p>")).status()).toBe(
      403
    );
    expect(
      (
        await request.get(`/api/content/${SLUG}`, {
          headers: as(volunteer.shiftboardId),
        })
      ).status()
    ).toBe(403);

    // first save is a sanitized draft; nothing is live yet
    const first = await put(
      BUILTIN_ADMIN,
      null,
      '<p onclick="x()">Hi <a href="javascript:alert(1)">bad</a><script>alert(1)</script><strong style="color: red">ok</strong></p>'
    );
    expect(first.status()).toBe(200);
    const v1 = await first.json();
    expect(v1.html).toBe(
      '<p>Hi <a>bad</a><strong style="color:red">ok</strong></p>'
    );
    expect(await live()).toBeUndefined();
    expect((await post({ publish: v1.id })).status()).toBe(200);
    expect((await live()).id).toBe(v1.id);

    // a second draft leaves v1 live
    const v2 = await (await put(BUILTIN_ADMIN, v1.id, "<p>v2</p>")).json();
    expect((await live()).id).toBe(v1.id);

    // a ContentEditor saving on top of v1 is refused with the newer draft
    await assignRole(volunteer.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    const stale = await put(volunteer.shiftboardId, v1.id, "<p>mine</p>");
    expect(stale.status()).toBe(409);
    expect((await stale.json()).current).toMatchObject({
      html: "<p>v2</p>",
      id: v2.id,
      isDraft: true,
    });
    // only the open draft can be published
    expect((await post({ publish: v1.id })).status()).toBe(409);

    // history: newest first, with who + when; one live row, one open draft
    let rows = await history();
    expect(rows.map((v) => v.id)).toEqual([v2.id, v1.id]);
    expect(rows[0]).toMatchObject({ isCurrent: true, isDraft: true });
    expect(rows[1]).toMatchObject({ isCurrent: true, isDraft: false });
    expect(rows[1].publishedBy).toBeTruthy();
    expect(rows[0].savedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);

    // publishing v2 retires v1
    expect((await post({ publish: v2.id })).status()).toBe(200);
    expect((await live()).html).toBe("<p>v2</p>");
    rows = await history();
    expect(rows.find((v) => v.id === v1.id)?.isCurrent).toBe(false);

    // a discarded draft never goes live
    const v3 = await (
      await put(volunteer.shiftboardId, v2.id, "<p>v3</p>")
    ).json();
    expect((await post({ discard: v3.id })).status()).toBe(200);
    expect((await live()).id).toBe(v2.id);
    const [n] = await getPool().query(
      "SELECT COUNT(*) AS n FROM op_content WHERE slug = ? AND valid_to IS NULL",
      [SLUG]
    );
    expect(Number((n as { n: number }[])[0].n)).toBe(1);

    // "X is editing"
    await request.post(`/api/content/${SLUG}`, {
      data: JSON.stringify({ editing: true }),
      headers: as(BUILTIN_ADMIN),
    });
    const beat = await (
      await request.post(`/api/content/${SLUG}`, {
        data: JSON.stringify({ editing: true }),
        headers: as(ADMIN_VOLUNTEER.shiftboardId),
      })
    ).json();
    expect(beat.others).toHaveLength(1);
    await request.post(`/api/content/${SLUG}`, {
      data: JSON.stringify({ editing: false }),
      headers: as(BUILTIN_ADMIN),
    });
  });

  test("UI: edit the public Home, then restore the built-in text", async ({
    page,
  }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/home");
    const block = page.locator('[data-content-slug="home.overview"]');
    await expect(block).toContainText("collaborative research project");

    await block.getByRole("button", { name: "Edit" }).click();
    const editor = block.locator('[contenteditable="true"]');
    await expect(editor).toBeVisible();
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("E2E edited the the overview");
    // #873 c: the style check holds the save until each issue is handled
    await block.getByRole("button", { name: "Save draft" }).click();
    await expect(block.getByText('Repeated word "the"')).toBeVisible();
    await block.getByRole("button", { name: "Fix" }).click();
    await expect(block.getByText('Repeated word "the"')).toHaveCount(0);
    await block.getByRole("button", { name: "Save draft" }).click();
    // a draft: the live text stays until it's published
    await expect(block.getByText("not live yet")).toBeVisible();
    await expect(block).toContainText("collaborative research project");

    const dialog = page.getByRole("dialog");
    await block.getByRole("button", { name: "Review & publish" }).click();
    await expect(
      dialog.locator("ins", { hasText: "E2E edited" })
    ).toBeVisible();
    await expect(
      dialog.locator("del", { hasText: "collaborative" })
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(block).toContainText("E2E edited the overview");
    await expect(block).not.toContainText("collaborative research project");

    // restoring the built-in text makes it the draft; publish puts it back
    await block.getByRole("button", { name: "History" }).click();
    await expect(dialog.getByText("E2E Admin").first()).toBeVisible();
    // newest version, compared with the one before it (the built-in text)
    await expect(
      dialog.locator("ins", { hasText: "E2E edited" })
    ).toBeVisible();
    await dialog.getByText("Built-in text").click();
    await dialog.getByRole("button", { name: "Restore as draft" }).click();
    await dialog.getByRole("button", { name: "Publish", exact: true }).click();
    await expect(block).toContainText("collaborative research project");
    await expect(block.getByText("not live yet")).toHaveCount(0);
  });
});
