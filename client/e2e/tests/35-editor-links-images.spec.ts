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

// #873 editor b: links to places in the app, and images (uploaded, pasted or
// dropped) served from /api/content/images.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_620,
  playaName: "E2E ImageReader",
  worldName: "Image Reader",
  email: "e2e-image@test.local",
  passcode: "6262",
});
// 1×1 transparent PNG
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const clean = async () => {
  const db = getPool();
  await db.execute(
    "DELETE FROM op_content WHERE slug LIKE 'e2e.%' OR slug = 'home.overview'"
  );
  await db.execute("DELETE FROM op_content_images WHERE changed_by = ?", [
    ADMIN_VOLUNTEER.shiftboardId,
  ]);
};

test.describe("editor links + images (#873 b)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clean();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
  });

  test.afterAll(async () => {
    await clean();
    await cleanupAllTestData();
    await closePool();
  });

  test("API: SuperAdmin upload, public read, html keeps app links + images", async ({
    playwright,
    request,
  }) => {
    const upload = (who: number, type: string, body: Buffer) =>
      request.post("/api/content/images", {
        data: body,
        headers: { ...as(who), "Content-Type": type },
      });
    expect(
      (await upload(volunteer.shiftboardId, "image/png", PNG)).status()
    ).toBe(403);
    expect(
      (
        await upload(
          ADMIN_VOLUNTEER.shiftboardId,
          "image/svg+xml",
          Buffer.from("<svg/>")
        )
      ).status()
    ).toBe(415);
    const res = await upload(ADMIN_VOLUNTEER.shiftboardId, "image/png", PNG);
    expect(res.status()).toBe(201);
    const { src } = await res.json();
    expect(src).toMatch(/^\/api\/content\/images\/\d+$/);

    // readable signed out, served as the stored type
    const anon = await playwright.request.newContext({
      baseURL: test.info().project.use.baseURL,
    });
    const img = await anon.get(src);
    expect(img.status()).toBe(200);
    expect(img.headers()["content-type"]).toBe("image/png");
    expect(img.headers()["x-content-type-options"]).toBe("nosniff");
    expect(Buffer.from(await img.body()).equals(PNG)).toBe(true);
    expect((await anon.get("/api/content/images/999999999")).status()).toBe(
      404
    );
    await anon.dispose();

    const saved = await request.put("/api/content/e2e.links", {
      data: JSON.stringify({
        baseId: null,
        html: `<p><a href="/help">Help</a> <a href="#profile">profile</a> <img src="${src}" width="200" style="aspect-ratio: 2 / 1"><img src="data:image/png;base64,AAAA"></p>`,
      }),
      headers: as(ADMIN_VOLUNTEER.shiftboardId),
    });
    expect(saved.status()).toBe(200);
    const { html } = await saved.json();
    expect(html).toContain('<a href="/help">Help</a>');
    expect(html).toContain('<a href="#profile">profile</a>');
    expect(html).toContain(
      `<img src="${src}" width="200" style="aspect-ratio:2 / 1" />`
    );
    expect(html).not.toContain("data:");
  });

  test("UI: link to a page in the app, upload an image", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/home");
    const block = page.locator('[data-content-slug="home.overview"]');
    await block.getByRole("button", { name: "Edit" }).click();
    const editor = block.locator('[contenteditable="true"]');
    await editor.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("See ");
    await block
      .getByRole("button", { name: "Link to a page in the app" })
      .click();
    await page.getByRole("menuitem", { name: "Help", exact: true }).click();
    await block.locator('input[type="file"]').setInputFiles({
      buffer: PNG,
      mimeType: "image/png",
      name: "dot.png",
    });
    await expect(editor.locator("img")).toHaveCount(1);
    await block.getByRole("button", { name: "Save draft" }).click();
    await block.getByRole("button", { name: "Review & publish" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Publish", exact: true })
      .click();

    await expect(block.getByRole("link", { name: "Help" })).toHaveAttribute(
      "href",
      "/help"
    );
    await expect(block.locator("img")).toHaveAttribute(
      "src",
      /^\/api\/content\/images\/\d+$/
    );
  });
});
