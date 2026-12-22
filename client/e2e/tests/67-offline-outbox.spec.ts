import { expect, request, test, type Page } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  IDS,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #746 #223: notes and reviews written without signal are kept (sealed) on the
// tablet and sent later, once, without overwriting. Synthetic text only.
const S = FUTURE_SHIFT;
const WORK_SLOT = IDS.testTimePosition + 60; // non-lead position on S
const LEAD = makeTestVolunteer({
  playaName: "E2E Lead Ann",
  shiftboardId: IDS.volunteer1,
});
const WORKER = SHIFT_VOLUNTEER;
const NOTE = "synthetic: the tarp blew off twice";

const count = async (note: string) => {
  const [rows] = await getPool().query(
    "SELECT COUNT(*) AS n FROM op_notes WHERE note = ?",
    [note]
  );
  return Number((rows as { n: number }[])[0].n);
};
const review = async () => {
  const [rows] = await getPool().query(
    "SELECT notes, rating FROM op_volunteer_shifts WHERE shiftboard_id = ? AND time_position_id = ?",
    [WORKER.shiftboardId, WORK_SLOT]
  );
  return (rows as { notes: null | string; rating: null | number }[])[0];
};
// the key the roster page loads (not the one the sign-in landing page asked for)
const keyLoaded = (page: Page) =>
  page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/auth/outbox-key") &&
      r.frame().url().includes("/shifts/")
  );
const sealed = (page: Page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("census-outbox:"))
      .map((k) => localStorage.getItem(k) ?? "")
  );

test.describe("offline outbox (#746)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [LEAD, WORKER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertFullShift(S);
    await insertFullShift(CURRENT_SHIFT); // supplies the non-lead position type
    await db.query(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1)`,
      [WORK_SLOT, S.shiftTimesId, CURRENT_SHIFT.positionTypeId]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(WORKER.shiftboardId, WORK_SLOT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a note and a review written offline are sent later, once", async ({
    context,
    page,
  }) => {
    await signInAs(page, LEAD);
    const keyed = keyLoaded(page);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    await keyed;
    await page.getByRole("button", { name: /Shift notes/ }).click();
    const box = page.getByLabel("Note about this shift");
    await expect(box).toBeVisible();
    const row = page.getByRole("row").filter({ hasText: WORKER.playaName });
    await expect(row).toBeVisible();

    await context.setOffline(true);
    await box.fill(NOTE);
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(
      page.getByText("1 saved on this tablet, not sent yet.")
    ).toBeVisible();
    await expect(page.getByText("Not sent yet", { exact: true })).toBeVisible();
    await expect(box).toHaveValue("");

    await row.getByRole("button", { name: "Review" }).click();
    await page.getByLabel("Notes").fill("synthetic: steady on the clicker");
    await page.getByRole("button", { name: "Update review" }).click();
    await expect(page.getByText(/2 saved on this tablet/)).toBeVisible();

    const rowsOnDisk = await sealed(page);
    expect(rowsOnDisk).toHaveLength(2);
    expect(rowsOnDisk.join()).not.toContain("synthetic");
    expect(await count(NOTE)).toBe(0);

    await context.setOffline(false);
    await expect(page.getByText("All sent")).toBeVisible();
    await expect(page.getByText(/saved on this tablet/)).toHaveCount(0);
    expect(await count(NOTE)).toBe(1);
    expect(await review()).toEqual({
      notes: "synthetic: steady on the clicker",
      rating: 3,
    });
    expect(await sealed(page)).toHaveLength(0);
  });

  test("a sealed entry survives a reload and is sent from there", async ({
    page,
  }) => {
    const note = "synthetic: radio battery was flat";
    await signInAs(page, LEAD);
    const keyed = keyLoaded(page);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    await keyed;
    // the server cannot be reached for writes
    await page.route("**/api/shifts/*/notes", (route) =>
      route.request().method() === "POST" ? route.abort() : route.continue()
    );
    await page.getByRole("button", { name: /Shift notes/ }).click();
    await page.getByLabel("Note about this shift").fill(note);
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(page.getByText(/1 saved on this tablet/)).toBeVisible();

    await page.reload();
    await expect(page.getByText(/1 saved on this tablet/)).toBeVisible();
    expect(await count(note)).toBe(0);
    await page.unroute("**/api/shifts/*/notes");
    await page.getByRole("button", { name: "Send now" }).click();
    await expect(page.getByText("All sent")).toBeVisible();
    expect(await count(note)).toBe(1);
  });

  test("a late review is added under the stored one, not over it", async () => {
    const lead = await request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: {
        Cookie: buildSessionCookieHeader(LEAD.shiftboardId),
      },
    });
    const patch = async (notes: string, rating: number, base?: object) => {
      const res = await lead.patch(
        `/api/shifts/${S.shiftTimesId}/volunteers`,
        {
          data: JSON.stringify({
            base,
            notes,
            rating,
            shiftboardId: WORKER.shiftboardId,
            timePositionId: WORK_SLOT,
            updateType: "updateTypeReview",
          }),
        }
      );
      expect(res.status()).toBe(200);
    };
    await patch("synthetic: first", 4);
    const nothing = { notes: "", rating: null };
    await patch("synthetic: second", 2, nothing);
    await patch("synthetic: second", 2, nothing); // a retried send
    expect(await review()).toEqual({
      notes:
        "synthetic: first\n\nAlso from E2E Lead Ann (rating: Needs coaching):\nsynthetic: second",
      rating: 4,
    });
    await lead.dispose();
  });
});
