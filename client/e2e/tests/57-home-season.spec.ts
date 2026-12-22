import { type APIRequestContext, expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { IDS, makeTestVolunteer, signInAs } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteFullShift,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
  type TestShiftSetup,
} from "../helpers/db";

// #784: the Home message follows the season, from the event dates, the
// released shifts and the survey link.
const volunteer = makeTestVolunteer({
  shiftboardId: IDS.adminVolunteer,
  playaName: "E2E Season Admin",
});
const inAMonth = new Date(Date.now() + 30 * 86_400_000)
  .toISOString()
  .slice(0, 10);
const SHIFT: TestShiftSetup = {
  categoryId: IDS.testCategory,
  categoryName: "E2E Season Category",
  department: "E2E Testing",
  shiftNameId: IDS.testShiftName,
  shiftName: "E2E Season Shift",
  shiftTimesId: IDS.testShiftTime,
  startTime: `${inAMonth} 10:00`,
  endTime: `${inAMonth} 14:00`,
  positionTypeId: IDS.testPositionType,
  positionName: "E2E Season Position",
  timePositionId: IDS.testTimePosition,
  slots: 1,
};

let dates: RowDataPacket[] = [];
const restoreDates = async () => {
  for (const d of dates) {
    await getPool().execute("UPDATE op_dates SET date = ? WHERE date_id = ?", [
      d.day,
      d.date_id,
    ]);
  }
};
// the Pacific day, `daysAgo` days back (the database may be on UTC)
const day = (daysAgo: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(
    Date.now() - daysAgo * 86_400_000
  );
// make the event one day long, `daysAgo` days back: the same answer whatever
// dates earlier specs left behind
const endEvent = async (daysAgo: number) => {
  await restoreDates();
  await getPool().execute("UPDATE op_dates SET date = ?", [day(daysAgo)]);
};
// shift setup adds a row like this for an off-season meeting day
const MEETING_DATE_ID = 9_000_784;
const removeMeetingDay = () =>
  getPool().execute("DELETE FROM op_dates WHERE date_id = ?", [
    MEETING_DATE_ID,
  ]);
const clearContent = () =>
  getPool().execute(
    "DELETE FROM op_content WHERE slug IN ('fact.survey.link', 'setting.home.season') OR slug LIKE 'home.season.%'"
  );
const season = async (request: APIRequestContext) =>
  (await request.get("/api/season")).json();

test.describe("Home season (#784)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clearContent();
    [dates] = await getPool().query<RowDataPacket[]>(
      "SELECT date_id, DATE_FORMAT(date, '%Y-%m-%d') AS day FROM op_dates"
    );
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, 1); // SuperAdmin
    await assignRole(volunteer.shiftboardId, 1000012); // Behavioral Standards
  });

  test.afterEach(async () => {
    await removeMeetingDay();
    await restoreDates();
    await clearContent();
    await deleteFullShift(SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("API (public): off season, survey, event, shifts open and full", async ({
    request,
  }) => {
    await endEvent(100);
    expect((await season(request)).season).toBe("off");
    // an off-season meeting day is not "the Census is happening now"
    await getPool().execute(
      "INSERT INTO op_dates (date_id, date, datename) VALUES (?, ?, ?)",
      [MEETING_DATE_ID, day(0), day(0)]
    );
    expect((await season(request)).season).toBe("off");
    await removeMeetingDay();

    await endEvent(10);
    expect(await season(request)).toMatchObject({
      season: "survey",
      surveyLink: "https://census.burningman.org",
    });
    // publishing the survey link empty ends the survey season
    await getPool().execute(
      "INSERT INTO op_content (slug, html, is_draft, valid_from) VALUES ('fact.survey.link', '', FALSE, NOW())"
    );
    expect((await season(request)).season).toBe("off");

    await endEvent(0);
    expect((await season(request)).season).toBe("event");

    await endEvent(100);
    await insertFullShift(SHIFT);
    expect(await season(request)).toMatchObject({
      season: "open",
      year: Number(inAMonth.slice(0, 4)),
    });
    await insertVolunteerShift(volunteer.shiftboardId, SHIFT.timePositionId);
    expect((await season(request)).season).toBe("full");
  });

  test("Home and the checklist page show the survey; the copy stays editable", async ({
    page,
  }) => {
    await endEvent(10);
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Census is counted/ })
    ).toBeVisible();
    // on-playa build (CI): external links offer to email themselves
    await expect(
      page.getByRole("button", { name: "Take the survey" })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Set yourself a reminder" })
    ).toHaveAttribute("href", "/census-survey-reminders");

    await signInAs(page, volunteer);
    await page.goto("/");
    await expect(page.getByText(/Census is counted/)).toBeVisible();

    // saving from the editor keeps the {year} and {survey} placeholders
    await page.goto("/home");
    const block = page.locator('[data-content-slug="home.season.survey"]');
    await block.getByRole("button", { name: "Edit" }).click();
    const editor = block.locator('[contenteditable="true"]');
    await editor.getByText("thank you").click();
    await page.keyboard.press("End");
    await page.keyboard.type(" Again");
    await block.getByRole("button", { name: "Save draft" }).click();
    await expect(block.getByText("not live yet")).toBeVisible();
    const [draft] = await (
      await page.request.get("/api/content/home.season.survey")
    ).json();
    expect(draft.html).toContain('href="{survey}"');
    expect(draft.html).toContain("The {year} Census");
  });

  test("an editor can pin the message and go back to automatic", async ({
    browser,
    page,
  }) => {
    await endEvent(100); // automatic says off season
    await signInAs(page, volunteer);
    await page.goto("/home");
    const picker = page.getByRole("combobox", { name: /Home message/ });
    await expect(picker).toContainText("Automatic");
    await picker.click();
    await page.getByRole("option", { name: "Survey" }).click();
    await expect(
      page.getByRole("heading", { name: /Census is counted/ })
    ).toBeVisible();

    // everyone sees it, signed out too
    const visitor = await browser.newContext();
    expect(await season(visitor.request)).toMatchObject({
      auto: "off",
      chosen: "survey",
      season: "survey",
    });
    await visitor.close();

    await picker.click();
    await page.getByRole("option", { name: /Automatic/ }).click();
    await expect(
      page.getByRole("heading", { name: /will be released in June/ })
    ).toBeVisible();
  });
});
