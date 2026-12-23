import { expect, request, test } from "@playwright/test";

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

// #229: the reviews page, for coordinators, and for a shift's leads about the
// people on it. Synthetic text only.
const S = FUTURE_SHIFT;
const OTHER_TYPE = CURRENT_SHIFT;
const EARLIER = IDS.testShiftTime + 50; // same shift type as S
const LED = IDS.testShiftTime + 51; // same type; the worker was its lead
const WORK_SLOT = IDS.testTimePosition + 50; // non-lead position on S
const EARLIER_WORK = IDS.testTimePosition + 51;
const LED_LEAD = IDS.testTimePosition + 52;
const LEAD = makeTestVolunteer({
  playaName: "E2E Lead Ann",
  shiftboardId: IDS.volunteer1,
});
const CO_LEAD = makeTestVolunteer({
  playaName: "E2E Lead Bo",
  shiftboardId: IDS.volunteer2,
});
const COORD = makeTestVolunteer({
  playaName: "E2E Coord",
  shiftboardId: IDS.volunteer3,
});
const WORKER = SHIFT_VOLUNTEER;
const ROLE_VC_ID = 2000052;

interface IRow {
  canReview: boolean;
  isPast: boolean;
  shiftboardId: number;
  shiftTimesId: number;
}

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });
const list = async (viewer: number, query = ""): Promise<IRow[]> => {
  const res = await (await as(viewer)).get(`/api/reviews${query}`);
  expect(res.status()).toBe(200);
  return (await res.json()).reviews;
};
const shiftsOf = (rows: IRow[], who: number) =>
  rows
    .filter((r) => r.shiftboardId === who)
    .map((r) => r.shiftTimesId)
    .sort();

test.describe("Reviews page (#229)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [LEAD, CO_LEAD, COORD, WORKER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(COORD.shiftboardId, ROLE_VC_ID);
    await insertFullShift(S);
    await insertFullShift(OTHER_TYPE); // supplies the non-lead position type
    await db.query(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, remove_shift_time, add_shift_time)
       VALUES (?, ?, '2025-08-28 10:00', '2025-08-28 14:00', 0, 1),
              (?, ?, '2025-08-27 10:00', '2025-08-27 14:00', 0, 1)`,
      [EARLIER, S.shiftNameId, LED, S.shiftNameId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1)`,
      [
        WORK_SLOT,
        S.shiftTimesId,
        OTHER_TYPE.positionTypeId,
        EARLIER_WORK,
        EARLIER,
        OTHER_TYPE.positionTypeId,
        LED_LEAD,
        LED,
        S.positionTypeId,
      ]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(CO_LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(WORKER.shiftboardId, WORK_SLOT);
    await insertVolunteerShift(WORKER.shiftboardId, EARLIER_WORK);
    await insertVolunteerShift(WORKER.shiftboardId, LED_LEAD);
    await insertVolunteerShift(
      WORKER.shiftboardId,
      OTHER_TYPE.timePositionId
    );
    await insertVolunteerShift(COORD.shiftboardId, OTHER_TYPE.timePositionId);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("the whole list is for coordinators", async () => {
    const anon = await request.newContext({ baseURL: "http://localhost:3000" });
    expect((await anon.get("/api/reviews")).status()).toBe(401);
    for (const who of [LEAD, WORKER]) {
      const res = await (await as(who.shiftboardId)).get("/api/reviews");
      expect(res.status()).toBe(403);
    }
    const rows = await list(COORD.shiftboardId);
    expect(shiftsOf(rows, WORKER.shiftboardId)).toEqual(
      [EARLIER, LED, OTHER_TYPE.shiftTimesId, S.shiftTimesId].sort()
    );
    // never your own
    expect(shiftsOf(rows, COORD.shiftboardId)).toEqual([]);
  });

  test("a lead gets their crew, this shift type, no lead positions", async () => {
    const query = `?timeId=${S.shiftTimesId}`;
    const rows = await list(LEAD.shiftboardId, query);
    expect(shiftsOf(rows, WORKER.shiftboardId)).toEqual(
      [EARLIER, S.shiftTimesId].sort()
    );
    expect(rows.map((r) => r.shiftboardId)).toEqual(
      rows.map(() => WORKER.shiftboardId)
    );
    const past = rows.find((r) => r.shiftTimesId === EARLIER)!;
    const here = rows.find((r) => r.shiftTimesId === S.shiftTimesId)!;
    expect([past.isPast, here.isPast]).toEqual([true, false]);
    // writes go by the row's own shift: they did not lead the earlier one
    expect([past.canReview, here.canReview]).toEqual([false, true]);
    // the same crew, everything, for a coordinator
    const all = await list(COORD.shiftboardId, query);
    expect(shiftsOf(all, WORKER.shiftboardId)).toEqual(
      [EARLIER, LED, OTHER_TYPE.shiftTimesId, S.shiftTimesId].sort()
    );
    const worker = await as(WORKER.shiftboardId);
    expect((await worker.get(`/api/reviews${query}`)).status()).toBe(403);
    // leading one shift says nothing about another
    const elsewhere = await (
      await as(LEAD.shiftboardId)
    ).get(`/api/reviews?timeId=${OTHER_TYPE.shiftTimesId}`);
    expect(elsewhere.status()).toBe(403);
  });

  test("leads get no review control for other leads", async () => {
    const canReview = async (viewer: number) => {
      const res = await (await as(viewer)).get(
        `/api/shifts/${S.shiftTimesId}/volunteers`
      );
      return (await res.json()).volunteerList.find(
        (v: { shiftboardId: number }) =>
          v.shiftboardId === CO_LEAD.shiftboardId
      ).canReview;
    };
    expect(await canReview(LEAD.shiftboardId)).toBe(false);
    expect(await canReview(COORD.shiftboardId)).toBe(true);
  });

  test("the shift page opens the crew's past reviews", async ({ page }) => {
    await page.setViewportSize({ height: 768, width: 1024 }); // the tablet
    await signInAs(page, LEAD);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    await page.getByRole("link", { name: "Past reviews of this crew" }).click();
    await expect(page).toHaveURL(`/reviews?timeId=${S.shiftTimesId}`);
    const rows = page.getByRole("row").filter({ hasText: WORKER.playaName });
    await expect(rows).toHaveCount(1); // starts on "Past"
    await expect(rows).toContainText("2025-08-28 10:00");
  });

  test("a coordinator reviews from the list", async ({
    page,
  }) => {
    await page.setViewportSize({ height: 768, width: 1024 });
    await signInAs(page, COORD);
    await page.goto("/reviews");
    const row = page
      .getByRole("row")
      .filter({ hasText: WORKER.playaName })
      .filter({ hasText: "2025-08-28" });
    const dialog = page.getByRole("dialog");
    const notes = dialog.getByLabel("Notes");
    await row.getByRole("button", { name: "Review" }).click();
    await notes.fill("synthetic: from the list");
    await dialog.getByRole("button", { name: "Update review" }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("synthetic: from the list");
    await expect(row).toContainText("E2E Coord, ");
  });
});
