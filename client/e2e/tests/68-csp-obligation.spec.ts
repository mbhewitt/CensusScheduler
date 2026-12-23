import { readFileSync } from "node:fs";

import { expect, test } from "@playwright/test";
import dayjs from "dayjs";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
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

// #774: camp and ticket roles (and Census SAPs) ask for Census Shift Points.
// Staff are excused except for camping. Assigning warns, never blocks, and an
// Admin report shows who is short: signed up beside earned.
const LAB_ROLE = 2000009; // 16 CSP
const TICKET_ROLE = 2000011; // 14 CSP
const STAFF_ROLE = 2000006;
const person = (n: number, name: string) =>
  makeTestVolunteer({
    email: `e2e-csp-${n}@test.local`,
    passcode: `68${n}0`,
    playaName: name,
    shiftboardId: 9_000_680 + n,
    worldName: `${name} World`,
  });
const camper = person(1, "E2E Csp Camper");
const staffTicket = person(2, "E2E Csp Staffticket");
const staffCamper = person(3, "E2E Csp Staffcamper");
const nobody = person(4, "E2E Csp Nobody");
const newcomer = person(5, "E2E Csp Newcomer");

const shift = (n: number, day: dayjs.Dayjs): TestShiftSetup => ({
  categoryId: 9_000_680,
  categoryName: "E2E CSP Category",
  department: "E2E Testing",
  endTime: day.format("YYYY-MM-DD 14:00"),
  positionName: `E2E CSP Position ${n}`,
  positionTypeId: 9_000_680 + n,
  shiftName: `E2E CSP Shift ${n}`,
  shiftNameId: 9_000_680 + n,
  shiftTimesId: 9_000_680 + n,
  slots: 9,
  startTime: day.format("YYYY-MM-DD 10:00"),
  timePositionId: 9_000_680 + n,
});
const PAST = shift(1, dayjs().subtract(3, "day")); // 4 CSP, never checked in
const NEXT = shift(2, dayjs().add(7, "day")); // 6 CSP
const DROPPED = shift(3, dayjs().add(8, "day")); // 3 CSP, removed again
const CANCELED = shift(4, dayjs().add(9, "day")); // 5 CSP, canceled
const POINTS = [4, 6, 3, 5];

const admin = { Cookie: buildSessionCookieHeader(1) };

const thresholds = (lab: number | null, ticket: number | null) =>
  Promise.all([
    getPool().query(
      "UPDATE op_roles SET census_shift_points = ? WHERE role_id = ?",
      [lab, LAB_ROLE]
    ),
    getPool().query(
      "UPDATE op_roles SET census_shift_points = ? WHERE role_id = ?",
      [ticket, TICKET_ROLE]
    ),
  ]);

test.describe("Census Shift Points owed (#774)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await thresholds(16, 14);
    for (const v of [camper, staffTicket, staffCamper, nobody, newcomer]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(camper.shiftboardId, LAB_ROLE);
    await assignRole(staffTicket.shiftboardId, STAFF_ROLE);
    await assignRole(staffTicket.shiftboardId, TICKET_ROLE);
    await assignRole(staffCamper.shiftboardId, STAFF_ROLE);
    await assignRole(staffCamper.shiftboardId, LAB_ROLE);

    const db = getPool();
    for (const [i, s] of [PAST, NEXT, DROPPED, CANCELED].entries()) {
      await insertFullShift(s);
      await db.query(
        "UPDATE op_shift_time_position SET sap_points = ? WHERE time_position_id = ?",
        [POINTS[i], s.timePositionId]
      );
      await insertVolunteerShift(camper.shiftboardId, s.timePositionId);
    }
    await db.query(
      "UPDATE op_volunteer_shifts SET remove_shift = 1 WHERE time_position_id = ?",
      [DROPPED.timePositionId]
    );
    await db.query(
      "UPDATE op_shift_times SET canceled = 1 WHERE shift_times_id = ?",
      [CANCELED.shiftTimesId]
    );
  });

  test.afterAll(async () => {
    await thresholds(null, null);
    await cleanupAllTestData();
    await closePool();
  });

  test("the report shows signed up beside earned; Admin only", async ({
    request,
  }) => {
    for (const headers of [
      {},
      { Cookie: buildSessionCookieHeader(camper.shiftboardId) },
    ]) {
      const res = await request.get("/api/checks", { headers });
      expect([401, 403]).toContain(res.status());
    }
    const { short } = await (
      await request.get("/api/checks", { headers: admin })
    ).json();
    const mine = (id: number) =>
      short.find((p: { shiftboardId: number }) => p.shiftboardId === id);
    expect(mine(camper.shiftboardId)).toMatchObject({
      earned: 5, // the canceled shift
      noShow: 4,
      required: 16,
      signed: 15, // 4 + 6 + the canceled 5
      why: ["CensusLabCamp 16"],
      withdrawn: 3,
    });
    // Staff: excused from the ticket's points, not from camping's
    expect(mine(staffTicket.shiftboardId)).toBeUndefined();
    expect(mine(staffCamper.shiftboardId)).toMatchObject({
      required: 16,
      why: ["CensusLabCamp 16"],
    });
    expect(mine(nobody.shiftboardId)).toBeUndefined();
  });

  test("granting a ticket role warns and still grants it", async ({
    request,
  }) => {
    const res = await request.post(`/api/roles/${TICKET_ROLE}/volunteers`, {
      data: JSON.stringify({ shiftboardId: newcomer.shiftboardId }),
      headers: admin,
    });
    expect(res.status()).toBe(201);
    expect((await res.json()).warning).toContain("0 of the 14 CSP");
    const [rows] = await getPool().query(
      "SELECT 1 FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ? AND remove_role = false",
      [newcomer.shiftboardId, TICKET_ROLE]
    );
    expect(rows).toHaveLength(1);
  });

  test("Admin sees the list, switches to not-yet-earned and exports", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/checks");
    const row = page.getByRole("row", { name: /E2E Csp Camper/ });
    await expect(row).toContainText("CensusLabCamp 16");
    await page.getByRole("button", { name: "Not yet earned" }).click();
    await expect(row).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page
        .locator("section", { hasText: "Census Shift Points owed" })
        .getByRole("button", { name: "Download CSV" })
        .click(),
    ]);
    const csv = readFileSync(await download.path(), "utf8");
    expect(csv).toContain(
      '"E2E Csp Camper","E2E Csp Camper World","16","CensusLabCamp 16","15","5","4","3"'
    );
  });

  test("Staff who camp still see what camping asks for", async ({ page }) => {
    await signInAs(page, staffCamper);
    await page.goto(`/volunteers/${staffCamper.shiftboardId}/info`);
    await expect(
      page.getByText("Sign up for shifts worth at least 16 CSP.")
    ).toBeVisible();
  });
});
