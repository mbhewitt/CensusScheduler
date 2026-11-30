import { expect, type Page, test } from "@playwright/test";
import sharp from "sharp";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";

// #762 (Mew 2026-11-30): upload, edit, delete; once a curator approves a
// photo the uploader can only request removal.

const ROLE_CONTENT_EDITOR_ID = 2000047;

const jpeg = (color: string) =>
  sharp({ create: { background: color, channels: 3, height: 300, width: 500 } })
    .jpeg()
    .toBuffer();

const upload = async (page: Page, names: string[]) => {
  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(
      await Promise.all(
        names.map(async (name, i) => ({
          buffer: await jpeg(i ? "#06c" : "#c60"),
          mimeType: "image/jpeg",
          name,
        }))
      )
    );
};

test.describe.serial("Photos", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_CONTENT_EDITOR_ID);
    for (const v of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER])
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("upload needs consent; duplicates are skipped; edit and delete", async ({
    page,
  }) => {
    await signInAs(page, SHIFT_VOLUNTEER);
    await page.goto("/photos");
    const choose = page.getByText("Choose photos");
    await expect(choose).toBeVisible();
    await expect(
      page.locator("label").filter({ hasText: "Choose photos" })
    ).toHaveClass(/Mui-disabled/);
    await page.getByRole("checkbox").check();
    await upload(page, ["a.jpg", "b.jpg"]);
    await expect(page.getByText("2 added.")).toBeVisible({ timeout: 30_000 });
    await upload(page, ["a.jpg"]);
    await expect(page.getByText("0 added, 1 already uploaded.")).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole("img", { name: /Photo \d+/ })).toHaveCount(2);

    // rotate the first one, then delete the other
    await page
      .getByRole("img", { name: /Photo \d+/ })
      .first()
      .click();
    await page.getByRole("button", { name: "Edit picture" }).click();
    await page.getByRole("button", { name: "Rotate right" }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Photo saved")).toBeVisible();

    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("img", { name: /Photo \d+/ })
      .last()
      .click();
    await page.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Photo deleted")).toBeVisible();
    await expect(page.getByRole("img", { name: /Photo \d+/ })).toHaveCount(1);
  });

  test("a curator approves; then the uploader can only ask for removal", async ({
    browser,
  }) => {
    const curator = await browser.newPage();
    await signInAs(curator, ADMIN_VOLUNTEER);
    await curator.goto("/photos");
    await curator.getByRole("tab", { name: "Curate" }).click();
    await curator
      .getByRole("img", { name: /Photo \d+/ })
      .first()
      .click();
    // saving closes the dialog, so the switch never shows as checked
    const saved = curator.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.ok()
    );
    await curator.getByLabel(/Approved: signed-in volunteers/).click();
    await saved;
    await curator.close();

    const page = await browser.newPage();
    await signInAs(page, SHIFT_VOLUNTEER);
    await page.goto("/photos");
    await page
      .getByRole("img", { name: /Photo \d+/ })
      .first()
      .click();
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);
    await page.getByRole("button", { name: "Request removal" }).click();
    await page.getByLabel("Why should it be removed?").fill("I'm in it");
    await page.getByRole("button", { name: "Send removal request" }).click();
    await expect(page.getByText("Removal requested").first()).toBeVisible();

    // and the API agrees: no delete after approval
    const [{ id }] = await (
      await page.request.get("/api/photos?view=mine")
    ).json();
    expect((await page.request.delete(`/api/photos/${id}`)).status()).toBe(403);
    // the shared view shows it to everyone signed in
    expect(
      (await (await page.request.get("/api/photos?view=shared")).json()).length
    ).toBe(1);
    await page.close();
  });
});
