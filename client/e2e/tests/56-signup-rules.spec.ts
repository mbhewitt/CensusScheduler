import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";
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
import { buildSessionCookieHeader } from "../helpers/session";

// #852 / #573: the roster's rules hold at the API, not only in the dialogs.
const shift: TestShiftSetup = {
  categoryId: 9_056_001,
  categoryName: "E2E AddRules Category",
  department: "Gate",
  endTime: "2027-08-30 12:00",
  positionName: "E2E AddRules A",
  positionTypeId: 9_056_002,
  shiftName: "E2E AddRules Type",
  shiftNameId: 9_056_003,
  shiftTimesId: 9_056_004,
  slots: 5,
  startTime: "2027-08-30 09:00",
  timePositionId: 9_056_005,
};
// a second position on the same shift time
const SLOT_B = 9_056_006;
const POSITION_B = 9_056_007;

const worker = makeTestVolunteer({ shiftboardId: 9_056_010 });
const outsider = makeTestVolunteer({ shiftboardId: 9_056_011 });
const admin = makeTestVolunteer({ shiftboardId: 9_056_012 });

const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const roster = `/api/shifts/${shift.shiftTimesId}/volunteers`;

test.describe("roster rules on the server (#852, #573)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await deleteFullShift(shift);
    await insertFullShift(shift);
    const db = getPool();
    await db.query(
      "INSERT INTO op_position_type (position_type_id, position, create_position) VALUES (?, 'E2E AddRules B', 1)",
      [POSITION_B]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1)`,
      [SLOT_B, shift.shiftTimesId, POSITION_B]
    );
    for (const v of [worker, outsider, admin]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
    await insertVolunteerShift(worker.shiftboardId, shift.timePositionId);
  });

  test.afterAll(async () => {
    await getPool().query(
      "DELETE FROM op_volunteer_shifts WHERE time_position_id = ?",
      [SLOT_B]
    );
    await cleanupAllTestData();
    await deleteFullShift(shift);
    await getPool().query(
      "DELETE FROM op_position_type WHERE position_type_id = ?",
      [POSITION_B]
    );
    await closePool();
  });

  test("an outsider can't check in, review or remove someone else", async ({
    request,
  }) => {
    const target = {
      shiftboardId: worker.shiftboardId,
      timePositionId: shift.timePositionId,
    };
    const checkIn = {
      ...target,
      isCheckedIn: true,
      updateType: "updateTypeCheckIn",
    };
    const review = {
      ...target,
      notes: "x",
      rating: 1,
      updateType: "updateTypeReview",
    };
    // both mounts of the same handler
    for (const url of [
      roster,
      `/api/volunteers/${outsider.shiftboardId}/shifts`,
    ]) {
      for (const data of [checkIn, review]) {
        const res = await request.patch(url, {
          data: JSON.stringify(data),
          headers: as(outsider.shiftboardId),
        });
        expect(res.status(), `${url} ${data.updateType}`).toBe(403);
      }
    }
    const remove = await request.delete(roster, {
      data: JSON.stringify(target),
      headers: as(outsider.shiftboardId),
    });
    expect(remove.status()).toBe(403);

    const allowed = await request.patch(roster, {
      data: JSON.stringify(review),
      headers: as(admin.shiftboardId),
    });
    expect(allowed.status()).toBe(200);
  });

  test("one spot per shift, admins included", async ({ request }) => {
    const add = (timePositionId: number) =>
      request.post(roster, {
        data: JSON.stringify({
          shiftboardId: worker.shiftboardId,
          timePositionId,
        }),
        headers: as(admin.shiftboardId),
      });

    const second = await add(SLOT_B);
    expect(second.status()).toBe(409);
    expect((await second.json()).message).toContain("already");
    // the same slot again is a re-add, still fine
    expect((await add(shift.timePositionId)).ok()).toBe(true);

    // the lead scheduler may still double up on purpose (#760 Q5)
    const draft = await request.post("/api/lead-round/schedule", {
      data: { shiftboardId: worker.shiftboardId, timePositionId: SLOT_B },
      headers: as(admin.shiftboardId),
    });
    expect(draft.status()).toBe(201);
    const published = await request.post("/api/lead-round/publish", {
      headers: as(admin.shiftboardId),
    });
    expect(await published.json()).toMatchObject({ added: 1, skipped: [] });
  });
});
