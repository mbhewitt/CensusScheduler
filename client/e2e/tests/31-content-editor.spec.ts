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

// #795 / #873: editable app copy in op_content (SCD2), SuperAdmin-only writes.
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

  test("API: SuperAdmin-only, sanitized, versioned, conflict-checked", async ({
    request,
  }) => {
    // reads are public; writes and history are SuperAdmin-only
    expect((await request.get("/api/content")).status()).toBe(200);
    const denied = await request.put(`/api/content/${SLUG}`, {
      data: JSON.stringify({ baseId: null, html: "<p>x</p>" }),
      headers: as(volunteer.shiftboardId),
    });
    expect(denied.status()).toBe(403);
    expect(
      (
        await request.get(`/api/content/${SLUG}`, {
          headers: as(volunteer.shiftboardId),
        })
      ).status()
    ).toBe(403);

    // first save, sanitized
    const first = await request.put(`/api/content/${SLUG}`, {
      data: JSON.stringify({
        baseId: null,
        html: '<p onclick="x()">Hi <a href="javascript:alert(1)">bad</a><script>alert(1)</script><strong style="color: red">ok</strong></p>',
      }),
      headers: as(BUILTIN_ADMIN),
    });
    expect(first.status()).toBe(200);
    const v1 = await first.json();
    expect(v1.html).toBe(
      '<p>Hi <a>bad</a><strong style="color:red">ok</strong></p>'
    );
    expect((await (await request.get("/api/content")).json())[SLUG].id).toBe(
      v1.id
    );

    // second save on top of v1
    const second = await request.put(`/api/content/${SLUG}`, {
      data: JSON.stringify({ baseId: v1.id, html: "<p>v2</p>" }),
      headers: as(BUILTIN_ADMIN),
    });
    const v2 = await second.json();

    // a save still based on v1 is refused with the newer version
    const stale = await request.put(`/api/content/${SLUG}`, {
      data: JSON.stringify({ baseId: v1.id, html: "<p>mine</p>" }),
      headers: as(ADMIN_VOLUNTEER.shiftboardId),
    });
    expect(stale.status()).toBe(409);
    expect((await stale.json()).current).toMatchObject({
      html: "<p>v2</p>",
      id: v2.id,
    });

    // history: newest first, with who + when
    const history = await (
      await request.get(`/api/content/${SLUG}`, { headers: as(BUILTIN_ADMIN) })
    ).json();
    expect(history.map((v: { id: number }) => v.id)).toEqual([v2.id, v1.id]);
    expect(history[0].savedAt).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/);
    const [rows] = await getPool().query(
      "SELECT COUNT(*) AS n FROM op_content WHERE slug = ? AND valid_to IS NULL",
      [SLUG]
    );
    expect(Number((rows as { n: number }[])[0].n)).toBe(1);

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
    await block.getByRole("button", { name: "Save" }).click();
    await expect(block.getByText('Repeated word "the"')).toBeVisible();
    await block.getByRole("button", { name: "Fix" }).click();
    await expect(block.getByText('Repeated word "the"')).toHaveCount(0);
    await block.getByRole("button", { name: "Save" }).click();
    await expect(block).toContainText("E2E edited the overview");
    await expect(block).not.toContainText("collaborative research project");

    await block.getByRole("button", { name: "History" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("E2E Admin")).toBeVisible();
    await dialog.getByText("Built-in text").click();
    await dialog.getByRole("button", { name: "Restore this version" }).click();
    await expect(block).toContainText("collaborative research project");
  });
});
