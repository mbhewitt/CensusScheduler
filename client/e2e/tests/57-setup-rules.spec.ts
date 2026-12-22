import { expect, test } from "@playwright/test";

import { makeTestVolunteer, ROLE_SUPER_ADMIN_ID } from "../fixtures/test-data";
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

// #852: the shift type form won't remove a time or position with volunteers on
// it; neither does the API.
const shift: TestShiftSetup = {
  categoryId: 9_057_001,
  categoryName: "E2E SetupRules Category",
  department: "Gate",
  endTime: "2027-08-30 12:00",
  positionName: "E2E SetupRules Position",
  positionTypeId: 9_057_002,
  shiftName: "E2E SetupRules Type",
  shiftNameId: 9_057_003,
  shiftTimesId: 9_057_004,
  slots: 5,
  startTime: "2027-08-30 09:00",
  timePositionId: 9_057_005,
};
const worker = makeTestVolunteer({ shiftboardId: 9_057_010 });
const admin = makeTestVolunteer({ shiftboardId: 9_057_011 });

test.describe("setup rules on the server (#852)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await deleteFullShift(shift);
    await insertFullShift(shift);
    for (const v of [worker, admin]) await insertVolunteer(v);
    await assignRole(admin.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await insertVolunteerShift(worker.shiftboardId, shift.timePositionId);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await deleteFullShift(shift);
    await closePool();
  });

  test("a time or position with volunteers can't be removed", async ({
    request,
  }) => {
    const slot = {
      alias: "",
      positionId: shift.positionTypeId,
      sapPoints: 1,
      slots: 5,
      timePositionId: shift.timePositionId,
    };
    const time = {
      endTime: shift.endTime,
      instance: "1",
      meal: "None",
      notes: "",
      positionList: [slot],
      startTime: shift.startTime,
      timeId: shift.shiftTimesId,
    };
    const save = (timeList: object[]) =>
      request.patch(`/api/shifts/types/${shift.shiftNameId}`, {
        data: JSON.stringify({
          information: {
            category: { id: shift.categoryId },
            details: "",
            isCheckInDefault: false,
            isCore: false,
            isOffPlaya: false,
            name: shift.shiftName,
          },
          positionList: [],
          timeList,
        }),
        headers: { cookie: buildSessionCookieHeader(admin.shiftboardId) },
      });

    // the whole time, then just the position off it
    expect((await save([])).status()).toBe(409);
    expect((await save([{ ...time, positionList: [] }])).status()).toBe(409);
    // nothing removed: saves
    expect((await save([time])).ok()).toBe(true);

    await getPool().query(
      "UPDATE op_volunteer_shifts SET remove_shift=true WHERE time_position_id=?",
      [shift.timePositionId]
    );
    expect((await save([])).ok()).toBe(true);
  });
});
