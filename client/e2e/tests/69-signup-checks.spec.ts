import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
  TestShiftSetup,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #439 / #616: the arrival date is checked against the shifts when either one
// changes, and an Admin has a list of tripped rules to reach out about.
const person = (n: number, name: string) =>
  makeTestVolunteer({
    email: `e2e-check-${n}@test.local`,
    passcode: `69${n}0`,
    playaName: name,
    shiftboardId: 9_000_690 + n,
    worldName: `${name} World`,
  });
const late = person(1, "E2E Check Late");
const signer = person(2, "E2E Check Signer");

// after Open Sunday, so nothing moves the arrival date by itself
const MONDAY = 13; // op_dates: Mon 2026-08-31
const ARRIVES_WEDNESDAY = "2026-09-02";
const shift: TestShiftSetup = {
  categoryId: 9_000_690,
  categoryName: "E2E Check Category",
  department: "E2E Testing",
  endTime: "2026-08-31 14:00",
  positionName: "E2E Check Position",
  positionTypeId: 9_000_690,
  shiftName: "E2E Check Shift",
  shiftNameId: 9_000_690,
  shiftTimesId: 9_000_690,
  slots: 9,
  startTime: "2026-08-31 10:00",
  timePositionId: 9_000_690,
};
const admin = { Cookie: buildSessionCookieHeader(1) };

test.describe("Sign-up checks (#439, #616)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    await db.query(
      "DELETE FROM op_check_reviews WHERE shiftboard_id >= 9000690"
    );
    const [rows] = await db.query(
      "SELECT date_id FROM op_dates WHERE date = ?",
      [ARRIVES_WEDNESDAY]
    );
    const wednesday = (rows as { date_id: number }[])[0].date_id;
    for (const v of [late, signer]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
      await db.query(
        "UPDATE op_volunteers SET arrival_date_id = ? WHERE shiftboard_id = ?",
        [wednesday, v.shiftboardId]
      );
    }
    await insertFullShift(shift);
    await db.query(
      "UPDATE op_shift_times SET start_date_id = ? WHERE shift_times_id = ?",
      [MONDAY, shift.shiftTimesId]
    );
    await insertVolunteerShift(late.shiftboardId, shift.timePositionId);
  });

  test.afterAll(async () => {
    await getPool().query(
      "DELETE FROM op_check_reviews WHERE shiftboard_id >= 9000690"
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("signing up for a shift before arrival warns, and does not block", async ({
    request,
  }) => {
    const res = await request.post(
      `/api/shifts/${shift.shiftTimesId}/volunteers/preflight`,
      {
        data: JSON.stringify({
          shiftboardId: signer.shiftboardId,
          timePositionId: shift.timePositionId,
        }),
        headers: { Cookie: buildSessionCookieHeader(signer.shiftboardId) },
      }
    );
    const body = await res.json();
    // once the shift has passed on the calendar it is also "over": not ours
    expect(
      body.blockers.filter((b: { code: string }) => b.code !== "started")
    ).toEqual([]);
    expect(body.warnings).toContain(
      "This shift (Mon 8/31) is before the arrival date on file (Wed 9/2). Change the arrival date or pick another shift."
    );
  });

  // The profile warns where the arrival date is chosen, off playa only, and the
  // test build is an on-playa one: check what that warning is drawn from.
  test("the profile is given both dates to compare", async ({ request }) => {
    const res = await request.get(`/api/volunteers/${late.shiftboardId}/info`, {
      headers: { Cookie: buildSessionCookieHeader(late.shiftboardId) },
    });
    const body = await res.json();
    expect(body.firstShiftDate).toBe("2026-08-31");
    expect(body.arrivalDate.date).toContain(ARRIVES_WEDNESDAY);
  });

  test("the list is Admin only and a review holds until something changes", async ({
    page,
    request,
  }) => {
    const theirs = { Cookie: buildSessionCookieHeader(late.shiftboardId) };
    const denied = await request.put("/api/checks", {
      data: JSON.stringify({
        rule: "arrival-after-shift",
        shiftboardId: late.shiftboardId,
      }),
      headers: theirs,
    });
    expect([401, 403]).toContain(denied.status());

    await signInAsBuiltinAdmin(page);
    await page.goto("/checks");
    const row = page.getByRole("row", { name: /E2E Check Late/ });
    await expect(row).toContainText("Arrives after their first shift");
    await expect(row).toContainText("Arrives Wed 9/2, first shift Mon 8/31");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page
        .locator("section", { hasText: "Sign-up rules tripped" })
        .getByRole("button", { name: "Download CSV" })
        .click(),
    ]);
    expect(readFileSync(await download.path(), "utf8")).toContain(
      `"E2E Check Late","E2E Check Late World","${late.email}","Arrives after their first shift"`
    );

    await page
      .getByRole("textbox", { name: "Note about E2E Check Late" })
      .fill("Texted them");
    await row.getByRole("button", { name: "Mark reviewed" }).click();
    await expect(row).toHaveCount(0);
    await page.getByRole("checkbox", { name: /Show reviewed/ }).check();
    await expect(row).toContainText("Reviewed: Texted them");

    // the arrival date moves: still wrong, but not what was reviewed
    await getPool().query(
      `UPDATE op_volunteers SET arrival_date_id =
         (SELECT date_id FROM op_dates WHERE date = '2026-09-01')
       WHERE shiftboard_id = ?`,
      [late.shiftboardId]
    );
    const { problems } = await (
      await request.get("/api/checks", { headers: admin })
    ).json();
    expect(
      problems.find(
        (p: { shiftboardId: number }) => p.shiftboardId === late.shiftboardId
      )
    ).toMatchObject({ note: "", reviewed: false, rule: "arrival-after-shift" });
  });
});
