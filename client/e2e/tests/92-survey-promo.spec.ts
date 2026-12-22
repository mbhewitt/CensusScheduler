// #855: the checklist item that promotes the post-event survey. It follows the
// Man burn date (BurnSat on the Dates page). Synthetic volunteer.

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

const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_920,
  playaName: "E2E Survey Sharer",
  worldName: "Survey Sharer",
  email: "e2e-survey-sharer@test.local",
  passcode: "9200",
});
const ITEM = "Help promote the post-event Census Online Survey";

const burnIn = (days: number) =>
  getPool().query(
    `UPDATE op_dates
     SET date = DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')) + INTERVAL ? DAY
     WHERE datename = 'BurnSat'`,
    [days]
  );

test.describe("Survey checklist item (#855)", () => {
  let burnSat: unknown;

  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    // Behavioral Standards signed, or an on-playa sign-in goes there first
    await assignRole(volunteer.shiftboardId, 1_000_012);
    const [rows] = await getPool().query(
      "SELECT date FROM op_dates WHERE datename = 'BurnSat'"
    );
    burnSat = (rows as { date: unknown }[])[0].date;
  });

  test.afterAll(async () => {
    await getPool().query(
      "UPDATE op_dates SET date = ? WHERE datename = 'BurnSat'",
      [burnSat]
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("reminders before the burn, the survey after, then nothing", async ({
    page,
  }) => {
    await burnIn(30);
    await signInAs(page, volunteer);
    await expect(page.getByText(ITEM)).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Add survey reminders" })
    ).toHaveAttribute("href", "/census-survey-reminders");
    const code = page.getByRole("img", {
      name: "QR code for the Census survey",
    });
    await expect(code).toHaveCount(0);

    await burnIn(-3);
    await page.reload();
    await expect(code).toBeVisible();
    expect(await decodeQr((await code.getAttribute("src")) ?? "")).toBe(
      "https://census.burningman.org"
    );
    // by file name: other checklist items have a "Save this code" link too
    await expect(
      page.locator('a[download="census-survey-qr.png"]')
    ).toHaveText("Save this code");

    await burnIn(-60);
    await page.reload();
    await expect(page.getByText("View/Add Census shifts")).toBeVisible();
    await expect(page.getByText(ITEM)).toHaveCount(0);
  });
});
