import { expect, test } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";

// #855 / UX-47: the reminder page offers the next event's dates from op_dates,
// and says so when there are none ahead.
const setBurnSat = (date: string) =>
  getPool().execute("UPDATE op_dates SET date = ? WHERE datename = 'BurnSat'", [
    date,
  ]);
const NEXT_YEAR = new Date().getFullYear() + 1;

test.describe("survey reminders follow the event dates", () => {
  let original = "";
  test.beforeAll(async () => {
    const [rows] = await getPool().query(
      "SELECT DATE_FORMAT(date, '%Y-%m-%d') AS d FROM op_dates WHERE datename = 'BurnSat'"
    );
    original = (rows as { d: string }[])[0].d;
  });
  test.afterAll(async () => {
    await setBurnSat(original);
    await closePool();
  });

  test("with the event past, no reminders and a plain message", async ({
    page,
    request,
  }) => {
    await setBurnSat("2020-09-05");
    await page.goto("/census-survey-reminders");
    await expect(
      page.getByText("The dates for the next event aren't set yet")
    ).toBeVisible();
    await expect(page.locator('a[href$=".ics"]')).toHaveCount(0);
    await expect(page.getByText("Reminder didn't open?")).toHaveCount(0);
    expect(
      (await request.get("/census-reminders/survey-all.ics")).status()
    ).toBe(404);
  });

  test("with the event ahead, its dates, files and QR code", async ({
    page,
    request,
  }) => {
    await setBurnSat(`${NEXT_YEAR}-09-04`);
    await page.goto("/census-survey-reminders");
    await expect(
      page.getByRole("link", { name: "Saturday night after the Man burns" })
    ).toBeVisible();
    await expect(
      page.getByText("September 4 at 10:00 PM Pacific time")
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: /QR code that adds/ })
    ).toBeVisible();
    const res = await request.get("/census-reminders/survey-recommended.ics");
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/calendar");
    const ics = await res.text();
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain(`DTSTART:${NEXT_YEAR}09`);
    // links already in newsletters keep working
    expect(
      (
        await request.get(
          "/census-reminders/2026-census-reminders-all.ics"
        )
      ).status()
    ).toBe(200);
  });
});
