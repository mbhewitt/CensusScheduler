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

// signInAs uses the tablet passcode form; uploads are refused on tablets, so
// drop the tablet cookie afterwards: the volunteer's own phone or computer
const signInOnOwnDevice = async (
  page: Page,
  v: Parameters<typeof signInAs>[1]
) => {
  await signInAs(page, v);
  await page.context().clearCookies({ name: "census-device" });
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
    await signInOnOwnDevice(page, SHIFT_VOLUNTEER);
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

    // rotate the first one (its edit icon opens the editor), then delete the
    // other with its delete icon (Mew 11/30)
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page.getByRole("button", { name: "Rotate right" }).click();
    // a standard crop box: drag on the photo (Mew 11/30)
    const photo = page.getByLabel("Photo to crop");
    await expect(photo).toBeVisible();
    const b = (await photo.boundingBox())!;
    await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width * 0.7, b.y + b.height * 0.8, {
      steps: 8,
    });
    await page.mouse.up();
    const saved = page.waitForRequest((r) => r.method() === "PATCH");
    await page.getByRole("button", { name: "Save" }).click();
    const sent = (await saved).postDataJSON();
    expect(sent.edits.rotate).toBe(90);
    expect(sent.edits.crop.width).toBeGreaterThan(0.4);
    await expect(page.getByText("Photo saved")).toBeVisible();

    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete" }).last().click();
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
    // the approve icon right on the photo (Mew 11/30)
    await curator.getByRole("button", { name: "Approve" }).first().click();
    await expect(curator.getByRole("button", { name: "Approve" })).toHaveCount(
      0
    );
    await curator.close();

    const page = await browser.newPage();
    await signInOnOwnDevice(page, SHIFT_VOLUNTEER);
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

  test("a Census tablet cannot upload", async ({ page }) => {
    await signInAs(page, SHIFT_VOLUNTEER);
    const res = await page.request.post("/api/photos", {
      multipart: {
        consent: "yes",
        file: {
          buffer: await jpeg("#0a0"),
          mimeType: "image/jpeg",
          name: "tablet.jpg",
        },
      },
    });
    expect(res.status()).toBe(403);
    expect((await res.json()).message).toContain("Census tablet");
  });
});
