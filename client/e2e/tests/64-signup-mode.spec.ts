import { expect, test } from "@playwright/test";
import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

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

// #807 section 3: "no sign-up" positions, and lead positions are assigned
// except a last-minute pick-up (Mew 2026-10-18, option a).

// shift times are Pacific wall clock; CI machines run on UTC
dayjs.extend(utc);
dayjs.extend(timezone);
const now = () => dayjs().tz("America/Los_Angeles");
const at = (when: dayjs.Dayjs) => when.format("YYYY-MM-DD HH:mm");
const shift = (id: number, name: string, start: dayjs.Dayjs) => ({
  categoryId: 9_000_820,
  categoryName: "E2E Mode Category",
  department: "E2E Testing",
  shiftNameId: 9_000_820,
  shiftName: "E2E Mode Shift",
  shiftTimesId: id,
  startTime: at(start),
  endTime: at(start.add(4, "hour")),
  positionTypeId: id,
  positionName: name,
  timePositionId: id,
  slots: 3,
});
const closed = shift(9_000_821, "E2E Closed Position", now().add(20, "day"));
const leadLater = shift(9_000_822, "E2E Lead Later", now().add(10, "day"));
const leadSoon = shift(9_000_823, "E2E Lead Soon", now().add(30, "minute"));

const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_820,
  playaName: "E2E Picker",
  worldName: "Pick Er",
  email: "e2e-picker@test.local",
  passcode: "8200",
});
const as = (shiftboardId: number) => ({
  cookie: buildSessionCookieHeader(shiftboardId),
});

test.describe.serial("Sign-up mode (#807)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    // on playa, signing yourself up needs the behavioral standards (#852)
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    for (const s of [closed, leadLater, leadSoon]) await insertFullShift(s);
    await getPool().execute(
      "UPDATE op_position_type SET no_signup = 1 WHERE position_type_id = ?",
      [closed.positionTypeId]
    );
    await getPool().execute(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id IN (?, ?)",
      [leadLater.positionTypeId, leadSoon.positionTypeId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("who can put whom on which position", async ({ request }) => {
    const add = async (s: ReturnType<typeof shift>, actor: number) => {
      const res = await request.post(
        `/api/shifts/${s.shiftTimesId}/volunteers`,
        {
          data: JSON.stringify({
            shiftboardId: volunteer.shiftboardId,
            timePositionId: s.timePositionId,
          }),
          headers: as(actor),
        }
      );
      return [res.status(), (await res.json()).blockers?.[0]?.code];
    };
    const self = volunteer.shiftboardId;
    const admin = ADMIN_VOLUNTEER.shiftboardId;

    expect(await add(closed, self)).toEqual([403, "no-signup"]);
    expect((await add(closed, admin))[0]).toBe(201);

    expect(await add(leadLater, self)).toEqual([403, "lead-assigned"]);
    expect((await add(leadLater, admin))[0]).toBe(201);

    // inside the last hour an empty lead slot can be picked up
    expect((await add(leadSoon, self))[0]).toBe(201);
  });
});
