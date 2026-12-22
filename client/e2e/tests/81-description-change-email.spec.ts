import { APIRequestContext, expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  publishDrafts,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #421: a changed description emails the people signed up, once each.
const DATE_ID = 9_000_813;
const VOLUNTEER = makeTestVolunteer({
  shiftboardId: 9_000_811,
  playaName: "E2E Reader",
  worldName: "Read Tester",
  email: "e2e-description@test.local",
  passcode: "8181",
});
const queued = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT body_text FROM op_email_queue WHERE category = 'description-change' AND `to` = ?",
    [VOLUNTEER.email]
  );
  return rows.map((r) => String(r.body_text));
};
const clearQueue = () =>
  getPool().execute("DELETE FROM op_email_queue WHERE `to` = ?", [
    VOLUNTEER.email,
  ]);
const savePosition = async (
  request: APIRequestContext,
  details: string,
  extra: Record<string, string> = {}
) => {
  const res = await request.patch(
    `/api/shifts/positions/${FUTURE_SHIFT.positionTypeId}`,
    {
      data: JSON.stringify({
        critical: false,
        details,
        endTimeOffset: 0,
        hiddenRole: { id: null }, // none, as the form sends it
        lead: false,
        name: "E2E Future Position",
        prerequisite: { id: null }, // none, as the form sends it
        role: { id: null }, // none, as the form sends it
        startTimeOffset: 0,
      }),
      headers: { cookie: buildSessionCookieHeader(1), ...extra },
    }
  );
  expect(res.status()).toBe(200);
};

test.describe("description change email (#421)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clearQueue();
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteer(VOLUNTEER);
    await insertVolunteerShift(
      VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
    // the shift type form needs the time on a calendar date, and reads the
    // text copies of the start and end
    await getPool().execute(
      "UPDATE op_shift_times SET start_time_text = DATE_FORMAT(start_time, '%Y-%m-%d %H:%i'), end_time_text = DATE_FORMAT(end_time, '%Y-%m-%d %H:%i') WHERE shift_times_id = ?",
      [FUTURE_SHIFT.shiftTimesId]
    );
    const day = FUTURE_SHIFT.startTime.slice(0, 10);
    await getPool().execute(
      "INSERT IGNORE INTO op_dates (date_id, date, datename) VALUES (?, ?, 'E2E Day')",
      [DATE_ID, day]
    );
    await getPool().execute(
      "UPDATE op_shift_times SET start_date_id = (SELECT date_id FROM op_dates WHERE date = ? LIMIT 1), end_date_id = start_date_id WHERE shift_times_id = ?",
      [day, FUTURE_SHIFT.shiftTimesId]
    );
  });

  test.afterAll(async () => {
    await clearQueue();
    await cleanupAllTestData();
    await getPool().execute("DELETE FROM op_dates WHERE date_id = ?", [DATE_ID]);
    await closePool();
  });

  test("one email per person; none when unchanged or opted out", async ({
    page,
    request,
  }) => {
    await savePosition(request, "<p>Bring water.</p>");
    let mail = await queued();
    expect(mail).toHaveLength(1);
    expect(mail[0]).toContain("• ");
    expect(mail[0]).toContain("E2E Future Position");

    // a second change joins the waiting email
    await savePosition(request, "<p>Bring water and a hat.</p>");
    expect(await queued()).toEqual(mail);

    await clearQueue();
    await savePosition(request, "<p><strong>Bring water</strong> and a hat.</p>");
    await savePosition(request, "<p>Changed quietly.</p>", {
      "x-census-no-notify": "1",
    });
    expect(await queued()).toEqual([]);

    // the shift type's own description, through its form and the drafts page
    await signInAsBuiltinAdmin(page);
    const edit = async (text: string) => {
      await page.goto(`/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`);
      const editor = page.locator('[contenteditable="true"]').first();
      await editor.fill(text);
      await page.getByRole("button", { name: "Update shift type" }).click();
      await page.waitForURL(/\/shifts\/types$/);
    };
    await edit("Meet at the tent.");
    await publishDrafts(page);
    mail = await queued();
    expect(mail).toHaveLength(1);

    await clearQueue();
    await edit("Meet at the flag.");
    await page.goto("/drafts");
    await page
      .getByLabel("Email people signed up for upcoming shifts")
      .uncheck();
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByText("Nothing waiting.")).toBeVisible();
    expect(await queued()).toEqual([]);
  });
});
