import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { FUTURE_SHIFT, makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";

// #875: ETL writers go through the API (Bearer CRON_SECRET) and row history
// names the job (changed_by = a fixed negative id).
const CRON = {
  authorization: `Bearer ${process.env.CRON_SECRET ?? "e2e-cron-secret-not-for-prod"}`,
};
const orphan = makeTestVolunteer({
  shiftboardId: 9_000_730, // fabricated id; canonical is 9_000_731
  playaName: "E2E Orphan",
  worldName: "Orphan Tester",
  email: "e2e-orphan@test.local",
  passcode: "7373",
});
const CANONICAL = 9_000_731;
const twin = makeTestVolunteer({
  shiftboardId: 9_000_732, // canonical 9_000_733 already has an account
  playaName: "E2E Twin",
  worldName: "Twin Tester",
  email: "e2e-twin@test.local",
  passcode: "7474",
});
const twinCanonical = makeTestVolunteer({
  shiftboardId: 9_000_733,
  playaName: "E2E Twin Canon",
  worldName: "Twin Canon",
  email: "e2e-twin-canon@test.local",
  passcode: "7575",
});

test.describe("system writers via the API (#875)", () => {
  test.beforeAll(async () => {
    const db = getPool();
    await cleanupAllTestData();
    // sb_pinfo is an ETL mirror, not in the app schema: minimal stand-in
    await db.execute(
      "CREATE TABLE IF NOT EXISTS sb_pinfo (shiftboard_id BIGINT, email VARCHAR(255), valid_from DATETIME, valid_to DATETIME)"
    );
    await db.execute("DELETE FROM sb_pinfo WHERE email LIKE 'e2e-%'");
    await db.execute(
      "INSERT INTO sb_pinfo (shiftboard_id, email, valid_from) VALUES (?, ?, NOW()), (?, ?, NOW())",
      [CANONICAL, orphan.email, twinCanonical.shiftboardId, twin.email]
    );
    await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
      orphan.email,
    ]);
    for (const v of [orphan, twin, twinCanonical]) await insertVolunteer(v);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      orphan.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    const db = getPool();
    await db.execute("DELETE FROM sb_pinfo WHERE email LIKE 'e2e-%'");
    await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
      orphan.email,
    ]);
    await db.execute(
      "DELETE FROM op_volunteer_shifts WHERE shiftboard_id = ?",
      [CANONICAL]
    );
    await db.execute("DELETE FROM op_volunteers WHERE shiftboard_id = ?", [
      CANONICAL,
    ]);
    await cleanupAllTestData();
    await closePool();
  });

  test("machine routes need the cron secret", async ({ request }) => {
    for (const path of ["/api/cron/reconcile-ids", "/api/cron/email-queue"]) {
      expect((await request.post(path)).status()).toBe(401);
      expect(
        (
          await request.post(path, {
            headers: { authorization: "Bearer wrong" },
          })
        ).status()
      ).toBe(401);
    }
  });

  test("email jobs queue through the API", async ({ request }) => {
    const send = (data: object) =>
      request.post("/api/cron/email-queue", {
        data: JSON.stringify(data),
        headers: { ...CRON, "Content-Type": "application/json" },
      });
    expect((await send({ to: "not-an-email", subject: "x" })).status()).toBe(
      400
    );
    const res = await send({
      bodyText: "Welcome!",
      category: "welcome",
      subject: "Welcome to Census",
      to: orphan.email,
    });
    expect(res.status()).toBe(201);
    const [rows] = await getPool().query<RowDataPacket[]>(
      "SELECT category, subject FROM op_email_queue WHERE `to` = ?",
      [orphan.email]
    );
    expect(rows).toEqual([
      { category: "welcome", subject: "Welcome to Census" },
    ]);
  });

  test("reconcile re-keys the safe case, reports merges, names the job", async ({
    request,
  }) => {
    const run = async (dry: boolean) =>
      (
        await request.post(`/api/cron/reconcile-ids${dry ? "?dryRun=1" : ""}`, {
          headers: CRON,
        })
      ).json();
    const pair = { from: orphan.shiftboardId, to: CANONICAL };
    const merge = { from: twin.shiftboardId, to: twinCanonical.shiftboardId };

    const dry = await run(true);
    expect(dry.fixed).toContainEqual(pair);
    expect(dry.merges).toContainEqual(merge);
    const db = getPool();
    const owner = async () => {
      const [rows] = await db.query<RowDataPacket[]>(
        "SELECT shiftboard_id FROM op_volunteers WHERE email = ?",
        [orphan.email]
      );
      return Number(rows[0].shiftboard_id);
    };
    expect(await owner()).toBe(orphan.shiftboardId);

    const live = await run(false);
    expect(live.fixed).toContainEqual(pair);
    expect(await owner()).toBe(CANONICAL);
    const [adopted] = await db.query<RowDataPacket[]>(
      "SELECT create_volunteer FROM op_volunteers WHERE shiftboard_id = ?",
      [CANONICAL]
    );
    expect(adopted[0].create_volunteer).toBe(0); // #780: not a new person
    const [shifts] = await db.query<RowDataPacket[]>(
      "SELECT changed_by FROM op_volunteer_shifts WHERE shiftboard_id = ?",
      [CANONICAL]
    );
    expect(shifts.map((r) => Number(r.changed_by))).toEqual([-1]);
    // the merge case is left alone
    const [twins] = await db.query<RowDataPacket[]>(
      "SELECT shiftboard_id FROM op_volunteers WHERE email = ?",
      [twin.email]
    );
    expect(Number(twins[0].shiftboard_id)).toBe(twin.shiftboardId);
  });
});
