import fs from "fs";
import path from "path";

import { test, expect, request, APIRequestContext } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";

// #1068 items 1 and 2: the SAPs page's Email and Assign.
const ROLE_STAFF_ID = 2000006;
const ROLE_DO_NOT_CONTACT_ID = 2000043;
const PRE_WED = 8; // 2026-08-26 in the reference seed

const quiet = makeTestVolunteer({
  shiftboardId: 9_000_890,
  playaName: "E2E Quiet",
  worldName: "Qui Et",
  email: "e2e-quiet@test.local",
  passcode: "8900",
});
const mailed = makeTestVolunteer({
  shiftboardId: 9_000_891,
  playaName: "E2E Mailed",
  worldName: "Mai Led",
  email: "e2e-mailed@test.local",
  passcode: "8910",
});
const staff = makeTestVolunteer({
  shiftboardId: 9_000_892,
  playaName: "E2E Staffer",
  worldName: "Sta Ff",
  email: "e2e-staffer@test.local",
  passcode: "8920",
});
// sap ids: quiet, mailed, free (for the staffer to be given)
const [QUIET_SAP, MAILED_SAP, FREE_SAP] = [9_000_893, 9_000_894, 9_000_895];
const FILES = process.env.SAP_FILES_DIR ?? "/tmp/census-e2e-saps/";
const FILE = "e2e-sap-57.pdf";
// staff with a shift only after opening: Monday 2026-08-31
const MONDAY_SHIFT = {
  ...FUTURE_SHIFT,
  shiftTimesId: 9_000_896,
  timePositionId: 9_000_897,
  startTime: "2026-08-31 10:00",
  endTime: "2026-08-31 14:00",
};

async function clean() {
  const db = getPool();
  await db.execute("DELETE FROM op_saps WHERE sap_id IN (?, ?, ?)", [
    QUIET_SAP,
    MAILED_SAP,
    FREE_SAP,
  ]);
  await db.execute("DELETE FROM op_email_queue WHERE `to` LIKE 'e2e-%'");
  await cleanupAllTestData();
}

test.describe("SAPs page: Email and Assign (#1068)", () => {
  let admin: APIRequestContext;

  test.beforeAll(async () => {
    await clean();
    for (const v of [quiet, mailed, staff]) await insertVolunteer(v);
    await assignRole(quiet.shiftboardId, ROLE_DO_NOT_CONTACT_ID);
    await assignRole(staff.shiftboardId, ROLE_STAFF_ID);
    await insertFullShift(MONDAY_SHIFT);
    await getPool().execute(
      "UPDATE op_shift_times SET start_date_id = 13 WHERE shift_times_id = ?",
      [MONDAY_SHIFT.shiftTimesId]
    );
    await getPool().execute(
      "UPDATE op_shift_time_position SET sap_points = 3 WHERE time_position_id = ?",
      [MONDAY_SHIFT.timePositionId]
    );
    await insertVolunteerShift(
      staff.shiftboardId,
      MONDAY_SHIFT.shiftTimesId,
      MONDAY_SHIFT.timePositionId
    );
    fs.mkdirSync(FILES, { recursive: true });
    fs.writeFileSync(path.join(FILES, FILE), "%PDF-1.4 made-up pass");
    for (const [sapId, owner, status] of [
      [QUIET_SAP, quiet.shiftboardId, "assigned"],
      [MAILED_SAP, mailed.shiftboardId, "assigned"],
      [FREE_SAP, null, "available"],
    ] as const) {
      await getPool().execute(
        `INSERT INTO op_saps (sap_id, filename, shiftboard_id, status, date_id, sap_date, burn_year)
         VALUES (?, ?, ?, ?, ?, '2026-08-26', 2026)`,
        [sapId, FILE, owner, status, PRE_WED]
      );
    }
    admin = await request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: { Cookie: buildSessionCookieHeader(1) },
    });
  });

  test.afterAll(async () => {
    await admin.dispose();
    fs.rmSync(path.join(FILES, FILE), { force: true });
    await clean();
    await closePool();
  });

  const sap = async (sapId: number) => {
    const [[row]] = await getPool().query<RowDataPacket[]>(
      "SELECT status, shiftboard_id FROM op_saps WHERE sap_id = ?",
      [sapId]
    );
    return row;
  };
  const queued = async (to: string) => {
    const [[row]] = await getPool().query<RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM op_email_queue WHERE category = 'sap' AND `to` = ?",
      [to]
    );
    return Number(row.n);
  };

  test("Email to a DoNotContact person: refused, pass not locked", async () => {
    const res = await admin.post(`/api/saps/${QUIET_SAP}/email`);
    expect(res.status()).toBe(409);
    expect((await res.json()).message).toContain("DoNotContact");
    expect((await sap(QUIET_SAP)).status).toBe("assigned");
    expect(await queued(quiet.email)).toBe(0);
  });

  test("Email to anyone else still queues and locks", async () => {
    const res = await admin.post(`/api/saps/${MAILED_SAP}/email`);
    expect(res.status()).toBe(200);
    expect((await sap(MAILED_SAP)).status).toBe("received");
    expect(await queued(mailed.email)).toBe(1);
  });

  test("Assign on the Staff choice works without a shift before opening", async () => {
    const res = await admin.post("/api/saps/assign", {
      data: JSON.stringify({ shiftboardId: staff.shiftboardId, date: "auto" }),
    });
    expect(await res.json()).toMatchObject({ statusCode: 200, sapId: FREE_SAP });
    expect(await sap(FREE_SAP)).toMatchObject({
      status: "assigned",
      shiftboard_id: staff.shiftboardId,
    });
  });
});
