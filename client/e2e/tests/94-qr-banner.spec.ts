// #942: the banner with three QR codes. The tablet WiFi password is typed in
// the browser and must not leave it. Synthetic data only.

import { expect, test } from "@playwright/test";

import { makeTestVolunteer, signInAs } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import { decodeQr } from "../helpers/qrDecode";

const admin = makeTestVolunteer({
  shiftboardId: 9_000_940,
  playaName: "E2E Banner Admin",
  worldName: "Banner Admin",
  email: "e2e-banner-admin@test.local",
  passcode: "9400",
});
const SECRET = "e2eSyntheticWifi7391";

test.describe("QR banner (#942)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(admin);
    await assignRole(admin.shiftboardId, 1);
    await assignRole(admin.shiftboardId, 1_000_012);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("draws three codes, and the WiFi password never leaves the browser", async ({
    context,
    page,
  }) => {
    const sent: string[] = [];
    context.on("request", (r) => {
      sent.push(`${r.url()} ${JSON.stringify(r.headers())} ${r.postData()}`);
    });
    page.on("websocket", (ws) =>
      ws.on("framesent", (f) => sent.push(String(f.payload)))
    );
    await page.addInitScript(() => {
      window.print = () => {
        document.title = "printed";
      };
    });

    await signInAs(page, admin);
    await page.goto("/printing");
    await page
      .getByRole("link", { name: "Banner with three QR codes" })
      .click();
    const print = page.getByRole("button", { name: "Print banner" });
    const code = (title: string) =>
      page.getByRole("img", { name: `QR code: ${title}` });
    const read = async (title: string) =>
      decodeQr((await code(title).getAttribute("src")) ?? "");

    await expect(print).toBeDisabled();
    await expect(code("Join the tablet WiFi")).toHaveCount(0);
    await page.getByLabel("WiFi password").fill(SECRET);
    await expect(code("Join the tablet WiFi")).toBeVisible();
    expect(await read("Join the tablet WiFi")).toBe(
      `WIFI:S:censusTablet;T:WPA;P:${SECRET};;`
    );
    const site = await page.getByLabel("Volunteer site address").inputValue();
    expect(await read("Volunteer site")).toBe(site);
    expect(await read("Feedback")).toBe(`${site}/contact`);

    await print.click();
    await expect(page).toHaveTitle("printed");
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("banner")).toBeVisible();
    await expect(page.getByLabel("WiFi password")).toBeHidden();
    await expect(page.locator("footer")).toBeHidden();
    await page.emulateMedia({ media: "screen" });

    // leave the page, which is when buffered telemetry goes out
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange"))
    );
    const stored = await page.evaluate(
      () =>
        JSON.stringify({ ...localStorage }) +
        JSON.stringify({ ...sessionStorage }) +
        document.cookie
    );
    await page.goto("/printing/banner");
    await expect(page.getByLabel("WiFi password")).toHaveValue("");

    const forms = [SECRET, Buffer.from(SECRET).toString("base64").slice(0, 20)];
    // the capture works: it saw the page's own requests
    expect(sent.some((s) => s.includes("/api/share-qr"))).toBe(true);
    for (const form of forms) {
      expect(sent.filter((s) => s.includes(form))).toEqual([]);
      expect(stored).not.toContain(form);
    }
  });
});
