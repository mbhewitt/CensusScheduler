import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { makeTestVolunteer } from "../fixtures/test-data";
import { findUnstampedWrites } from "../helpers/actorGuard";
import {
  closePool,
  deleteVolunteer,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #620: migration 024 turns on MariaDB system versioning (CI applies
// migrations with errors ignored, so this fails if it silently didn't);
// 025 + the app stamp changed_by so each version records who.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_700,
  playaName: "E2E History",
  worldName: "History Tester",
  email: "e2e-history@test.local",
  passcode: "7070",
});

test.describe("row history (#620)", () => {
  test.afterAll(async () => {
    await deleteVolunteer(volunteer.shiftboardId);
    await closePool();
  });

  test("record tables keep every version", async () => {
    const db = getPool();
    const [tables] = await db.query(
      "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'SYSTEM VERSIONED'"
    );
    const versioned = (tables as { t: string }[]).map((r) => r.t);
    for (const t of [
      "op_volunteers",
      "op_volunteer_shifts",
      "op_volunteer_roles",
      "op_shift_times",
    ]) {
      expect(versioned).toContain(t);
    }

    // history is never deleted, so read only what this run writes: an earlier
    // run against the same database left rows under the same id
    const [now] = await db.query("SELECT CAST(NOW(6) AS CHAR) AS since");
    const { since } = (now as { since: string }[])[0];
    await insertVolunteer(volunteer);
    await db.execute(
      "UPDATE op_volunteers SET location = 'E2E camp' WHERE shiftboard_id = ?",
      [volunteer.shiftboardId]
    );
    const [rows] = await db.query(
      "SELECT location FROM op_volunteers FOR SYSTEM_TIME ALL WHERE shiftboard_id = ? AND ROW_START >= ? ORDER BY ROW_START",
      [volunteer.shiftboardId, since]
    );
    expect((rows as { location: string }[]).map((r) => r.location)).toEqual([
      volunteer.location ?? "",
      "E2E camp",
    ]);
  });

  test("app writes record who made them", async ({ request }) => {
    const res = await request.patch(
      `/api/volunteers/${volunteer.shiftboardId}/info`,
      {
        data: JSON.stringify({ location: "E2E by admin" }),
        headers: { cookie: buildSessionCookieHeader(1) },
      }
    );
    expect(res.status()).toBe(200);
    const [rows] = await getPool().query(
      "SELECT location, changed_by FROM op_volunteers FOR SYSTEM_TIME ALL WHERE shiftboard_id = ? ORDER BY ROW_START DESC LIMIT 1",
      [volunteer.shiftboardId]
    );
    expect(
      (rows as { changed_by: number; location: string }[])[0]
    ).toMatchObject({
      changed_by: 1,
      location: "E2E by admin",
    });
  });

  test("no app write to a versioned table skips changed_by", () => {
    // the guard itself: an unstamped write is caught
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "actor-guard-"));
    fs.writeFileSync(
      path.join(dir, "bad.ts"),
      "pool.query(`UPDATE op_volunteers SET location=? WHERE shiftboard_id=?`);"
    );
    expect(findUnstampedWrites(dir)).toHaveLength(1);
    fs.rmSync(dir, { recursive: true });

    expect(findUnstampedWrites(path.join(__dirname, "../../src"))).toEqual([]);
  });
});
