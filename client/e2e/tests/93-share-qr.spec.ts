// #641: the code a volunteer saves or prints to share Census. Synthetic data.

import { expect, test } from "@playwright/test";

import { makeTestVolunteer, signInAs } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { decodeQr } from "../helpers/qrDecode";
import { buildSessionCookieHeader } from "../helpers/session";

const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_930,
  playaName: "E2E Code Sharer",
  worldName: "Code Sharer",
  email: "e2e-code-sharer@test.local",
  passcode: "9300",
});
const FILE = "e2e-share-qr";
const clean = () =>
  getPool().query("DELETE FROM op_qr_codes WHERE filename LIKE ?", [
    `${FILE}%`,
  ]);
const tag = async (type: string, payload: string) => {
  await clean();
  const [result] = await getPool().query(
    `INSERT INTO op_qr_codes (qr_type, filename, payload, settings, purpose)
     VALUES (?, ?, ?, '{}', 'download')`,
    [type, `${FILE}-${type}`, payload]
  );
  return (result as { insertId: number }).insertId;
};

test.describe("Share code (#641)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clean();
    await insertVolunteer(volunteer);
    // Behavioral Standards signed, or an on-playa sign-in goes there first
    await assignRole(volunteer.shiftboardId, 1_000_012);
  });

  test.afterAll(async () => {
    await clean();
    await cleanupAllTestData();
    await closePool();
  });

  test("points to the app, or the link code tagged for download", async ({
    request,
  }) => {
    const signedOut = await request.get("/api/share-qr", { maxRedirects: 0 });
    expect(signedOut.status()).not.toBe(200);
    const get = async () =>
      (
        await request.get("/api/share-qr", {
          headers: {
            cookie: buildSessionCookieHeader(volunteer.shiftboardId),
          },
        })
      ).json();

    const none = await get();
    expect(none).toEqual({
      appUrl: none.appUrl,
      imageSrc: null,
      url: none.appUrl,
    });

    const id = await tag("link", "https://example.org/e2e-share");
    expect(await get()).toEqual({
      appUrl: none.appUrl,
      imageSrc: `/api/qr/${id}.png`,
      url: "https://example.org/e2e-share",
    });

    // never a code that can hold a password
    await tag("wifi", "WIFI:S:e2e;T:WPA;P:e2e-only;;");
    expect(await get()).toEqual(none);
    await clean();
  });

  test("the checklist offers it and the flyer prints without the app around it", async ({
    page,
  }) => {
    await signInAs(page, volunteer);
    const code = page.getByRole("img", { name: "QR code to share Census" });
    await expect(code).toBeVisible();
    const { appUrl } = await (await page.request.get("/api/share-qr")).json();
    expect(await decodeQr((await code.getAttribute("src")) ?? "")).toBe(appUrl);
    await expect(
      page.getByRole("link", { name: "Save this code" })
    ).toHaveAttribute("download", "census-share-qr.png");

    await page
      .getByRole("link", { name: "Print a flyer for your camp" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Black Rock City Census" })
    ).toBeVisible();
    await expect(code).toBeVisible();

    await page.emulateMedia({ media: "print" });
    await expect(code).toBeVisible();
    await expect(page.locator("footer")).toBeHidden();
    await expect(page.locator("header")).toBeHidden();
    await expect(
      page.getByRole("button", { name: "Print flyer" })
    ).toBeHidden();
  });
});
