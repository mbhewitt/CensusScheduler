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
  ADMIN_VOLUNTEER,
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  IDS,
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #766: every review and note says who wrote it and when, taken from the row
// history. Synthetic text only.
const S = FUTURE_SHIFT;
const LEAD = makeTestVolunteer({
  playaName: "E2E Lead Ann",
  shiftboardId: IDS.volunteer1,
});
const OTHER = makeTestVolunteer({ shiftboardId: IDS.volunteer3 });
const WORKER = SHIFT_VOLUNTEER;
const WORK_SLOT = IDS.testTimePosition + 50;
const PAST_TIME = IDS.testShiftTime + 50;
const PAST_WORK = IDS.testTimePosition + 51;

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });

const roster = async (viewer: number) => {
  const api = await as(viewer);
  const res = await api.get(`/api/shifts/${S.shiftTimesId}/volunteers`);
  expect(res.status()).toBe(200);
  const body = await res.json();
  return body.volunteerList.find(
    (v: { shiftboardId: number }) => v.shiftboardId === WORKER.shiftboardId
  );
};

const patch = async (viewer: number, data: object) => {
  const api = await as(viewer);
  const res = await api.patch(`/api/shifts/${S.shiftTimesId}/volunteers`, {
    data: JSON.stringify({
      shiftboardId: WORKER.shiftboardId,
      timePositionId: WORK_SLOT,
      ...data,
    }),
  });
  expect(res.status()).toBe(200);
};
const review = (viewer: number, notes: string, rating = 4) =>
  patch(viewer, { notes, rating, updateType: "updateTypeReview" });

test.describe("Review and note authors (#766)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [LEAD, OTHER, WORKER, ADMIN_VOLUNTEER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await insertFullShift(S);
    await insertFullShift(CURRENT_SHIFT); // supplies the non-lead position type
    await db.query(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, remove_shift_time, add_shift_time)
       VALUES (?, ?, '2025-08-28 10:00', '2025-08-28 14:00', 0, 1)`,
      [PAST_TIME, S.shiftNameId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1)`,
      [
        WORK_SLOT,
        S.shiftTimesId,
        CURRENT_SHIFT.positionTypeId,
        PAST_WORK,
        PAST_TIME,
        CURRENT_SHIFT.positionTypeId,
      ]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(WORKER.shiftboardId, WORK_SLOT);
    await insertVolunteerShift(WORKER.shiftboardId, PAST_WORK);
    // imported text with no recorded person
    await db.query(
      `UPDATE op_volunteer_shifts SET rating = 3, notes = 'imported'
       WHERE shiftboard_id = ? AND time_position_id = ?`,
      [WORKER.shiftboardId, PAST_WORK]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("the author is who changed the text, not who last touched the row", async () => {
    expect((await roster(LEAD.shiftboardId)).written).toBeNull();

    await review(LEAD.shiftboardId, "synthetic: brought own gloves");
    // someone else checks them in afterwards: still the lead's review
    await patch(ADMIN_VOLUNTEER.shiftboardId, {
      isCheckedIn: true,
      updateType: "updateTypeCheckIn",
    });
    let row = await roster(LEAD.shiftboardId);
    expect(row.written.by).toBe("E2E Lead Ann");
    expect(row.written.at).toMatch(/\d{4}, \d{1,2}:\d{2}/);
    // saving the same text again doesn't take it over
    await review(ADMIN_VOLUNTEER.shiftboardId, "synthetic: brought own gloves");
    expect((await roster(LEAD.shiftboardId)).written.by).toBe("E2E Lead Ann");

    await review(ADMIN_VOLUNTEER.shiftboardId, "synthetic: gloves and hat");
    row = await roster(LEAD.shiftboardId);
    expect(row.written.by).toBe("E2E Admin");
    // no recorded person, no claim
    expect(row.pastReviews).toEqual([
      expect.objectContaining({ notes: "imported", written: null }),
    ]);
  });

  test("re-keying a walk-up account keeps the author", async () => {
    // what /api/cron/reconcile-ids does (system actor -1)
    const db = getPool();
    const rekey = (from: number, to: number) =>
      db.query(
        `UPDATE op_volunteer_shifts SET changed_by = -1, shiftboard_id = ?
         WHERE shiftboard_id = ? AND time_position_id = ?`,
        [to, from, WORK_SLOT]
      );
    const real = makeTestVolunteer({ shiftboardId: IDS.volunteer2 });
    await insertVolunteer(real);
    await rekey(WORKER.shiftboardId, real.shiftboardId);
    const api = await as(LEAD.shiftboardId);
    const body = await (
      await api.get(`/api/shifts/${S.shiftTimesId}/volunteers`)
    ).json();
    const row = body.volunteerList.find(
      (v: { shiftboardId: number }) => v.shiftboardId === real.shiftboardId
    );
    expect(row.written.by).toBe("E2E Admin");
    await rekey(real.shiftboardId, WORKER.shiftboardId);
  });

  test("authors are shown only to people who may read the review", async () => {
    for (const viewer of [OTHER.shiftboardId, WORKER.shiftboardId]) {
      const row = await roster(viewer);
      expect(row).toMatchObject({ notes: "", pastReviews: [], written: null });
    }
    const mine = async (viewer: number) => {
      const api = await as(viewer);
      const res = await api.get(
        `/api/volunteers/${WORKER.shiftboardId}/shifts`
      );
      expect(res.status()).toBe(200);
      return res.json();
    };
    expect(JSON.stringify(await mine(WORKER.shiftboardId))).not.toContain(
      "E2E Admin"
    );
    const seen = (await mine(ADMIN_VOLUNTEER.shiftboardId)).find(
      (s: { shift: { timePositionId: number } }) =>
        s.shift.timePositionId === WORK_SLOT
    );
    expect(seen.volunteer.written.by).toBe("E2E Admin");
  });

  test("the admin note on an account says who wrote it", async () => {
    const account = `/api/volunteers/${WORKER.shiftboardId}/account`;
    const admin = await as(ADMIN_VOLUNTEER.shiftboardId);
    const current = await (await admin.get(account)).json();
    const res = await admin.patch(account, {
      data: JSON.stringify({ ...current, notes: "synthetic: admin note" }),
    });
    expect(res.status()).toBe(200);
    expect((await (await admin.get(account)).json()).notesWritten.by).toBe(
      "E2E Admin"
    );
    const self = await as(WORKER.shiftboardId);
    const own = await (await self.get(account)).json();
    expect(own.notes).toBe("");
    expect(own.notesWritten).toBeNull();
  });

  test("the lead sees the author in the review dialog", async ({ page }) => {
    await page.setViewportSize({ height: 768, width: 1024 }); // the tablet
    await signInAs(page, LEAD);
    await page.goto(`/shifts/${S.shiftTimesId}/volunteers`);
    const row = page.getByRole("row").filter({ hasText: WORKER.playaName });
    await row.getByRole("button", { name: "Review" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText(/Written by E2E Admin, /)).toBeVisible();
    await expect(dialog.getByText("Author not recorded")).toBeVisible();
  });
});
