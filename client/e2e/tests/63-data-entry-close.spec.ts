import { expect, test } from "@playwright/test";

import {
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildDeviceCookieValue, DEVICE_COOKIE_NAME } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #1061 item 4: the correction window closes on purpose, not by accident.
const ROLE_DATA_ENTRY_ID = 25312;
const keyer = SHIFT_VOLUNTEER.shiftboardId;
const laptop = buildDeviceCookieValue("e2e-laptop-63", undefined, "data-entry");
const answers = {
  clicker: "123",
  pnum: "1",
  pden: "5",
  q1: "34",
  q2: "2",
  q3: "3",
  q4: "1",
  q5: "1",
  q6: "1",
  q7: "4",
  q8: ".",
  q9: "1",
  q10: "1",
};
const wipe = async () => {
  await getPool().execute("DELETE FROM op_entry_form");
  await getPool().execute("DELETE FROM op_entry_envelope");
};

test.describe("Data entry correction window (#1061)", () => {
  test.beforeAll(async ({ playwright }) => {
    await cleanupAllTestData();
    await wipe();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(keyer, ROLE_DATA_ENTRY_ID);
    await assignRole(keyer, ROLE_BEHAVIORAL_STANDARDS_ID);
    const request = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: {
        cookie: `${buildSessionCookieHeader(keyer)}; ${DEVICE_COOKIE_NAME}=${laptop}`,
      },
    });
    const envelope = await request.post("/api/data-entry", {
      data: JSON.stringify({
        year: 2026,
        site: "Gate",
        shiftDate: "2026-08-31",
      }),
    });
    const { envelopeId } = await envelope.json();
    const form = await request.post("/api/data-entry/forms", {
      data: JSON.stringify({ answers, envelopeId, seq: 1 }),
    });
    expect(form.status()).toBe(201);
    await request.dispose();
  });
  test.afterAll(async () => {
    await wipe();
    await cleanupAllTestData();
    await closePool();
  });

  test("asks before dropping edits, and reports a failed removal", async ({
    page,
    context,
  }) => {
    await signInAs(page, SHIFT_VOLUNTEER);
    await context.addCookies([
      { name: DEVICE_COOKIE_NAME, url: "http://localhost:3000", value: laptop },
    ]);
    await page.goto("/data-entry");
    await page.getByRole("tab", { name: "My forms" }).click();
    const row = page.getByRole("cell", { name: /Gate 2026-08-31/ });
    await row.click();
    const form = page.getByRole("dialog", { name: /form 1/ });
    const close = form.getByRole("button", { name: "Close" });
    const ask = page.getByRole("dialog", { name: "Close without saving?" });

    // nothing changed: it just closes
    await close.click();
    await expect(form).toBeHidden();

    // an answer changed with the number keys
    await row.click();
    await form.getByRole("cell", { name: "1. Age" }).click();
    await page.getByLabel("Keying form").focus();
    await page.keyboard.press("5");
    await page.keyboard.press("1");
    await close.click();
    await ask.getByRole("button", { name: "Keep editing" }).click();
    await expect(form).toContainText("51");
    await page.keyboard.press("Escape");
    await ask.getByRole("button", { name: "Discard" }).click();
    await expect(form).toBeHidden();

    await page.route("**/api/data-entry/forms/*", (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            json: { message: "Could not remove it just now." },
            status: 500,
          })
        : route.continue()
    );
    await row.click();
    page.once("dialog", (d) => d.accept());
    await form.getByRole("button", { name: "Remove form" }).click();
    await expect(form.getByRole("alert")).toContainText(
      "Could not remove it just now."
    );
  });
});
