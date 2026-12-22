import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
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

// #1061 items 1-3: what the data entry screen shows to whom, and on which date.
const ROLE_DATA_ENTRY_ID = 25312;
const ROLE_STATISTICIAN_ID = 2000060;
const statistician = makeTestVolunteer({
  shiftboardId: 9_000_756,
  playaName: "E2E Viewer",
  worldName: "View Tester",
  email: "e2e-viewer@test.local",
  passcode: "7560",
});
const outsider = makeTestVolunteer({
  shiftboardId: 9_000_759,
  playaName: "E2E Outsider",
  worldName: "Outside Tester",
  email: "e2e-outsider@test.local",
  passcode: "7590",
});
const keyer = SHIFT_VOLUNTEER.shiftboardId;
const laptop = buildDeviceCookieValue("e2e-laptop-56", undefined, "data-entry");
const year = 2026;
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

test.describe("Data entry: who sees what (#1061)", () => {
  test.beforeAll(async ({ playwright }) => {
    await cleanupAllTestData();
    await wipe();
    for (const v of [SHIFT_VOLUNTEER, statistician, outsider])
      await insertVolunteer(v);
    await assignRole(outsider.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(keyer, ROLE_DATA_ENTRY_ID);
    await assignRole(keyer, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(statistician.shiftboardId, ROLE_STATISTICIAN_ID);
    await assignRole(statistician.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    // one made-up form, keyed on a laptop
    const request = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: {
        cookie: `${buildSessionCookieHeader(keyer)}; ${DEVICE_COOKIE_NAME}=${laptop}`,
      },
    });
    const envelope = await request.post("/api/data-entry", {
      data: JSON.stringify({ year, site: "Gate", shiftDate: "2026-08-31" }),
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

  test("a keyer on an ordinary computer is told why, not shown an error", async ({
    page,
    request,
  }) => {
    const res = await request.get("/api/data-entry", {
      headers: { cookie: buildSessionCookieHeader(keyer) },
    });
    expect(res.status()).toBe(200);
    // the screen (and the download buttons) need these whoever is asking
    expect(await res.json()).toMatchObject({ forms: [], year });

    await signInAs(page, SHIFT_VOLUNTEER);
    await page.goto("/data-entry");
    await expect(
      page.getByText("only on the lab's data-entry laptops")
    ).toBeVisible();
  });

  test("someone with no data entry access is told so", async ({ page }) => {
    await signInAs(page, outsider);
    await page.goto("/data-entry");
    await expect(
      page.getByText("You do not have access to data entry.")
    ).toBeVisible();
  });

  test("someone who can only view sees the forms without changing tab", async ({
    page,
  }) => {
    await signInAs(page, statistician);
    await page.goto("/data-entry");
    await expect(page.getByRole("tab", { name: "All forms" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await expect(page.getByText(/^1 forms/)).toBeVisible();
    await expect(page.getByRole("cell", { name: /Gate/ })).toBeVisible();
  });

  test("the download is stamped with the Pacific time", async ({
    request,
  }) => {
    const res = await request.get(`/api/data-entry/export?year=${year}`, {
      headers: { cookie: buildSessionCookieHeader(statistician.shiftboardId) },
    });
    // census-2026-wide-YYYYMMDDHHmm.csv
    const [, y, mo, d, h, mi] = res
      .headers()
      ["content-disposition"].match(
        /-(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)\.csv/
      )!;
    const now = new Date().toLocaleString("sv-SE", {
      timeZone: "America/Los_Angeles",
    });
    const off =
      Date.parse(`${now.replace(" ", "T")}Z`) -
      Date.parse(`${y}-${mo}-${d}T${h}:${mi}:00Z`);
    expect(Math.abs(off)).toBeLessThan(10 * 60 * 1000);
  });

  test("the shift date defaults to today in Pacific time", async ({
    page,
    context,
  }) => {
    // 8 pm on the 30th in Black Rock City is already the 31st in UTC
    await page.clock.setFixedTime(new Date("2026-08-31T03:00:00Z"));
    await signInAs(page, SHIFT_VOLUNTEER);
    await context.addCookies([
      { name: DEVICE_COOKIE_NAME, url: "http://localhost:3000", value: laptop },
    ]);
    await page.goto("/data-entry");
    await expect(page.getByLabel("Shift date")).toHaveValue("2026-08-30");
  });
});
