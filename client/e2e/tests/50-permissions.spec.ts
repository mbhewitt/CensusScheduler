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
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #940: grants decide who runs a roster, sees and leaves reviews, cancels and
// edits shifts (migration 045).
const S = FUTURE_SHIFT;
const LEAD = makeTestVolunteer({ shiftboardId: IDS.volunteer1 });
const LEAD2 = makeTestVolunteer({ shiftboardId: IDS.volunteer2 });
const OTHER = makeTestVolunteer({ shiftboardId: IDS.volunteer3 });
const WORKER = SHIFT_VOLUNTEER;
// a non-lead slot on the same shift, and an earlier time of the same shift
const WORK_SLOT = IDS.testTimePosition + 50;
const PAST_TIME = IDS.testShiftTime + 50;
const PAST_WORK = IDS.testTimePosition + 51;
const PAST_LEAD = IDS.testTimePosition + 52;
const SHIFT_EDITOR_ROLE = 2000058;
const RESET_PASSWORD_ROLE = 2000059;

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });

test.describe("Permissions (#940)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [LEAD, LEAD2, OTHER, WORKER, ADMIN_VOLUNTEER]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await insertFullShift(S);
    await insertFullShift(CURRENT_SHIFT);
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
       VALUES (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1), (?, ?, ?, 5, 0, 1)`,
      [
        WORK_SLOT,
        S.shiftTimesId,
        CURRENT_SHIFT.positionTypeId,
        PAST_WORK,
        PAST_TIME,
        CURRENT_SHIFT.positionTypeId,
        PAST_LEAD,
        PAST_TIME,
        S.positionTypeId,
      ]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(LEAD2.shiftboardId, S.timePositionId);
    await insertVolunteerShift(WORKER.shiftboardId, WORK_SLOT);
    await insertVolunteerShift(WORKER.shiftboardId, PAST_WORK);
    await insertVolunteerShift(LEAD2.shiftboardId, PAST_LEAD);
    await db.query(
      `UPDATE op_volunteer_shifts SET rating = 4, notes = 'steady'
       WHERE time_position_id IN (?, ?, ?)`,
      [WORK_SLOT, PAST_WORK, PAST_LEAD]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  const roster = async (viewer: number) => {
    const api = await as(viewer);
    const res = await api.get(`/api/shifts/${S.shiftTimesId}/volunteers`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    const row = (id: number) =>
      body.volunteerList.find(
        (v: { shiftboardId: number }) => v.shiftboardId === id
      );
    return { body, row };
  };

  test("a lead sees and reviews their non-leads, with same-shift history", async () => {
    const { body, row } = await roster(LEAD.shiftboardId);
    expect(body.can).toMatchObject({ add: true, checkIn: true, remove: true });
    expect(row(WORKER.shiftboardId)).toMatchObject({
      canReview: true,
      notes: "steady",
      rating: 4,
    });
    expect(row(WORKER.shiftboardId).pastReviews).toHaveLength(1);
    // another lead: no review, no history, nor their own
    expect(row(LEAD2.shiftboardId)).toMatchObject({
      canReview: false,
      notes: "",
      pastReviews: [],
      rating: null,
    });
    expect(row(LEAD.shiftboardId).canReview).toBe(false);
  });

  test("someone not leading the shift sees no reviews and runs nothing", async () => {
    const { body, row } = await roster(OTHER.shiftboardId);
    expect(body.can).toMatchObject({
      add: false,
      cancel: false,
      remove: false,
    });
    expect(row(WORKER.shiftboardId)).toMatchObject({
      canReview: false,
      notes: "",
      pastReviews: [],
    });
  });

  test("a lead can't review a lead; an admin can", async () => {
    const review = (viewer: number, who: number) =>
      as(viewer).then((api) =>
        api.patch(`/api/shifts/${S.shiftTimesId}/volunteers`, {
          data: JSON.stringify({
            notes: "x",
            rating: 3,
            shiftboardId: who,
            timePositionId: S.timePositionId,
            updateType: "updateTypeReview",
          }),
        })
      );
    expect((await review(LEAD.shiftboardId, LEAD2.shiftboardId)).status()).toBe(
      403
    );
    expect(
      (await review(ADMIN_VOLUNTEER.shiftboardId, LEAD2.shiftboardId)).status()
    ).toBe(200);
    // nobody reviews themselves, admins included
    await insertVolunteerShift(ADMIN_VOLUNTEER.shiftboardId, S.timePositionId);
    expect(
      (
        await review(ADMIN_VOLUNTEER.shiftboardId, ADMIN_VOLUNTEER.shiftboardId)
      ).status()
    ).toBe(403);
  });

  test("nobody sees their own reviews", async () => {
    const api = await as(WORKER.shiftboardId);
    const res = await api.get(`/api/volunteers/${WORKER.shiftboardId}/shifts`);
    expect(res.status()).toBe(200);
    for (const item of await res.json()) {
      expect(item.volunteer).toMatchObject({ notes: "", rating: null });
    }
  });

  test("cancel by grant", async () => {
    const cancel = (viewer: number, canceled: boolean) =>
      as(viewer).then((api) =>
        api.patch(`/api/shifts/${S.shiftTimesId}/cancel`, {
          data: JSON.stringify({ canceled }),
        })
      );
    expect((await cancel(OTHER.shiftboardId, true)).status()).toBe(403);
    expect((await cancel(ADMIN_VOLUNTEER.shiftboardId, true)).status()).toBe(
      200
    );
    expect((await cancel(ADMIN_VOLUNTEER.shiftboardId, false)).status()).toBe(
      200
    );
  });

  test("ShiftEditor reads shift setup and saves drafts, nothing else", async () => {
    const api = await as(OTHER.shiftboardId);
    const draft = (path: string) =>
      api.post("/api/drafts", {
        data: JSON.stringify({
          after: { notes: "n" },
          label: "e2e",
          method: "PATCH",
          path,
        }),
      });
    const path = `/api/shifts/types/${S.shiftNameId}/times/${S.shiftTimesId}`;
    // these list shifts that aren't open yet (#869)
    const reads = () =>
      Promise.all(
        [
          `/api/shifts/types/${S.shiftNameId}`,
          `/api/shifts/types/${S.shiftNameId}/positions/${S.positionTypeId}/times`,
          `/api/shifts/types/${S.shiftNameId}/times/${S.shiftTimesId}/positions`,
          "/api/dates/1/shift-times",
        ].map(async (url) => (await api.get(url)).status())
      );
    expect(await reads()).toEqual([403, 403, 403, 403]);
    expect((await draft(path)).status()).toBe(403);
    await assignRole(OTHER.shiftboardId, SHIFT_EDITOR_ROLE);
    expect(await reads()).toEqual([200, 200, 200, 200]);
    const me = await (await api.get("/api/permissions/me")).json();
    expect(me.permissions).toContain("shift_setup:update");
    expect((await draft(path)).status()).toBe(201);
    expect((await draft("/api/roles/1")).status()).toBe(400);
  });

  test("ResetPassword finds someone (masked email) and resets them", async () => {
    const api = await as(LEAD.shiftboardId);
    const find = () =>
      api.get(`/api/passcode-reset?q=${encodeURIComponent(WORKER.playaName)}`);
    const reset = () =>
      api.patch(`/api/volunteers/${WORKER.shiftboardId}/account/passcode`, {
        data: JSON.stringify({ passcode: "6543" }),
      });
    expect((await find()).status()).toBe(403);
    expect((await reset()).status()).toBe(403);
    await assignRole(LEAD.shiftboardId, RESET_PASSWORD_ROLE);
    const [match] = await (await find()).json();
    expect(match).toEqual({
      email: expect.stringMatching(/^e•••@t•••\.local$/),
      playaName: WORKER.playaName,
      shiftboardId: WORKER.shiftboardId,
      worldName: WORKER.worldName,
    });
    expect((await reset()).status()).toBe(200);
    // never an Admin's passcode (no account takeover)
    const admin = await api.patch(
      `/api/volunteers/${ADMIN_VOLUNTEER.shiftboardId}/account/passcode`,
      { data: JSON.stringify({ passcode: "6543" }) }
    );
    expect(admin.status()).toBe(403);
  });

  test("R10: a VC reads someone's shifts to review them, changes nothing", async () => {
    const api = await as(LEAD2.shiftboardId);
    const shifts = () =>
      api.get(`/api/volunteers/${WORKER.shiftboardId}/shifts`);
    expect((await shifts()).status()).toBe(403);
    await assignRole(LEAD2.shiftboardId, 2000052);
    expect((await shifts()).status()).toBe(200);
    const del = await api.delete(
      `/api/volunteers/${WORKER.shiftboardId}/shifts`,
      {
        data: JSON.stringify({ timePositionId: WORK_SLOT }),
      }
    );
    expect(del.status()).toBe(403);
  });

  test("/permissions: Admins only, can't lock themselves out", async () => {
    const api = await as(WORKER.shiftboardId);
    expect((await api.get("/api/permissions")).status()).toBe(403);
    await assignRole(WORKER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    const data = await (await api.get("/api/permissions")).json();
    const manage = data.grants.find(
      (g: { permission: string }) => g.permission === "permissions:manage"
    );
    // removing every grant for the page still leaves Admins on it
    expect(
      (await api.delete(`/api/permissions?grantId=${manage.id}`)).status()
    ).toBe(200);
    expect((await api.get("/api/permissions")).status()).toBe(200);
    const { id: _id, ...grant } = manage;
    expect(
      (
        await api.post("/api/permissions", {
          data: JSON.stringify({ grant }),
        })
      ).status()
    ).toBe(201);
    expect(
      (
        await api.post("/api/permissions", {
          data: JSON.stringify({ grant: { ...grant, permission: "nope" } }),
        })
      ).status()
    ).toBe(400);
  });

  test("R1: a form's results roles see its answers (cascading), read-only", async () => {
    const db = getPool();
    const [ins] = await db.query(
      `INSERT INTO op_forms (slug, year, title, questions, status, changed_by)
       VALUES ('e2e-results', 2099, 'E2E results', '[]', 'published', -9)`
    );
    const formId = (ins as { insertId: number }).insertId;
    try {
      await db.query(
        "INSERT INTO op_form_responses (form_id, shiftboard_id, answers) VALUES (?, ?, '{}')",
        [formId, LEAD2.shiftboardId]
      );
      const api = await as(LEAD2.shiftboardId);
      const answers = () => api.get(`/api/forms/${formId}/responses`);
      expect((await answers()).status()).toBe(403);
      // results for any VolunteerCoordinator; SamplingVC includes it
      await db.query(
        "UPDATE op_forms SET results_role_ids = ? WHERE form_id = ?",
        [JSON.stringify([2000052]), formId]
      );
      await assignRole(LEAD2.shiftboardId, 2000053);
      const res = await answers();
      expect(res.status()).toBe(200);
      const [row] = await res.json();
      expect(row).toMatchObject({ score: 0, shiftboardId: LEAD2.shiftboardId });
      const list = await (await api.get("/api/forms?all=1")).json();
      expect(list.map((f: { formId: number }) => f.formId)).toEqual([formId]);
    } finally {
      await db.query("DELETE FROM op_form_responses WHERE form_id = ?", [
        formId,
      ]);
      await db.query("DELETE FROM op_forms WHERE form_id = ?", [formId]);
    }
  });

  test("R9: one Results page with a view per purpose", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/results?view=lead-schedule");
    await expect(page.getByLabel("View")).toContainText(
      "Lead shifts: preferences and schedule"
    );
  });
});
