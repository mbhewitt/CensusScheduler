import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #807 section 2: holding a lead position keeps you on that area's training.
const year = new Date().getFullYear() + 1;
const lead = {
  categoryId: 9_000_812,
  categoryName: "E2E Lead Category",
  department: "E2E Testing",
  shiftNameId: 9_000_812,
  shiftName: "E2E Lead Shift",
  shiftTimesId: 9_000_812,
  startTime: `${year}-08-20 10:00`,
  endTime: `${year}-08-20 14:00`,
  positionTypeId: 9_000_812,
  positionName: "E2E Area Shift Lead",
  timePositionId: 9_000_812,
  slots: 3,
};
const secondLead = {
  ...lead,
  shiftTimesId: 9_000_814,
  startTime: `${year}-08-21 10:00`,
  endTime: `${year}-08-21 14:00`,
  timePositionId: 9_000_814,
};
const training = {
  ...lead,
  shiftNameId: 9_000_813,
  shiftName: "E2E Lead Training",
  shiftTimesId: 9_000_813,
  startTime: `${year}-08-10 10:00`,
  endTime: `${year}-08-10 14:00`,
  positionTypeId: 9_000_813,
  positionName: "E2E Lead Trainee",
  timePositionId: 9_000_813,
};

const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_812,
  playaName: "E2E NewLead",
  worldName: "New Lead",
  email: "e2e-newlead@test.local",
  passcode: "8120",
});
const as = (shiftboardId: number) => ({
  cookie: buildSessionCookieHeader(shiftboardId),
});
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);
const self = () => as(volunteer.shiftboardId);

test.describe.serial("Lead training follows lead positions (#807)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    // on playa, signing yourself up needs the behavioral standards (#852)
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await insertFullShift(lead);
    await insertFullShift(secondLead);
    await insertFullShift(training);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  const onTraining = async () => {
    const [rows] = await getPool().execute(
      `SELECT 1 FROM op_volunteer_shifts
       WHERE shiftboard_id = ? AND time_position_id = ? AND remove_shift = 0`,
      [volunteer.shiftboardId, training.timePositionId]
    );
    return (rows as unknown[]).length === 1;
  };
  const data = (shift: typeof lead) =>
    JSON.stringify({
      shiftboardId: volunteer.shiftboardId,
      timePositionId: shift.timePositionId,
    });
  const url = (shift: typeof lead) =>
    `/api/shifts/${shift.shiftTimesId}/volunteers`;

  test("signs up, stays while they lead, comes off with the last one", async ({
    request,
  }) => {
    const patch = (enrollPositionId: number) =>
      request.patch(`/api/shifts/positions/${lead.positionTypeId}`, {
        data: JSON.stringify({
          critical: false,
          details: "",
          endTimeOffset: 0,
          enrollPositionId,
          hiddenRole: { id: null },
          lead: true,
          name: lead.positionName,
          prerequisite: { id: null },
          role: { id: null },
          startTimeOffset: 0,
        }),
        headers: admin(),
      });
    expect((await patch(lead.positionTypeId)).status()).toBe(400);
    expect((await patch(training.positionTypeId)).status()).toBe(200);

    // lead positions are assigned, not self-served, this far ahead
    const signUp = async (shift: typeof lead, headers = admin()) => {
      const res = await request.post(url(shift), {
        data: data(shift),
        headers,
      });
      expect(res.status()).toBe(201);
      return res.json();
    };
    const drop = async (shift: typeof lead, headers = self()) => {
      const res = await request.delete(url(shift), {
        data: data(shift),
        headers,
      });
      expect(res.ok()).toBe(true);
    };

    await signUp(lead);
    expect(await onTraining()).toBe(true);
    await signUp(secondLead);
    await drop(lead);
    expect(await onTraining()).toBe(true);
    await drop(secondLead);
    expect(await onTraining()).toBe(false);

    // taken off the training by an Admin: not added back
    await signUp(lead);
    expect(await onTraining()).toBe(true);
    await drop(training, admin());
    expect(await onTraining()).toBe(false);
    await drop(lead);
    await signUp(lead);
    expect(await onTraining()).toBe(false);

    // adding them by hand clears that
    await signUp(training, admin());
    await drop(lead);
    expect(await onTraining()).toBe(false);
    await signUp(lead);
    expect(await onTraining()).toBe(true);
  });
});
