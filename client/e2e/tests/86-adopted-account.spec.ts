// #780: a person Shiftboard already knows gets an app account at first Okta
// login under their Shiftboard id, and is not marked as a new volunteer.

import { readFileSync } from "fs";
import path from "path";

import type { Server } from "http";

import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2/promise";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { oktaCallback, startOktaMock } from "../helpers/okta";
import { buildSessionCookieHeader } from "../helpers/session";
import { makeTestVolunteer } from "../fixtures/test-data";

const KNOWN = 9_000_860; // in the Shiftboard mirror, no app account
const KNOWN_EMAIL = "e2e-adopted@test.local";
const NEW_EMAIL = "e2e-brand-new@test.local";
const stale = makeTestVolunteer({
  shiftboardId: 9_000_861,
  playaName: "E2E Stale Flag",
  worldName: "Stale Flag",
  email: "e2e-stale@test.local",
  passcode: "8610",
});

const unknown = makeTestVolunteer({
  shiftboardId: 9_000_862,
  playaName: "E2E Not Mirrored",
  worldName: "Not Mirrored",
  email: "e2e-not-mirrored@test.local",
  passcode: "8620",
});

const flag = async (email: string) => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT shiftboard_id, create_volunteer FROM op_volunteers WHERE email = ?",
    [email]
  );
  return rows[0];
};

const wipe = async () => {
  const db = getPool();
  await db.execute("DELETE FROM sb_pinfo WHERE email LIKE 'e2e-%'");
  await db.execute("DELETE FROM op_volunteers WHERE email IN (?, ?, ?, ?)", [
    KNOWN_EMAIL,
    NEW_EMAIL,
    stale.email,
    unknown.email,
  ]);
};

test.describe("adopting a Shiftboard person at first login (#780)", () => {
  let okta: Server;

  test.beforeAll(async () => {
    // sb_pinfo is an ETL mirror, not in the app schema: minimal stand-in
    await getPool().execute(
      "CREATE TABLE IF NOT EXISTS sb_pinfo (shiftboard_id BIGINT, email VARCHAR(255), valid_from DATETIME, valid_to DATETIME)"
    );
    await cleanupAllTestData();
    await wipe();
    await getPool().execute(
      "INSERT INTO sb_pinfo (shiftboard_id, email, valid_from) VALUES (?, ?, NOW()), (?, ?, NOW())",
      [KNOWN, KNOWN_EMAIL, stale.shiftboardId, stale.email]
    );
    okta = await startOktaMock();
  });

  test.afterAll(async () => {
    okta.close();
    await wipe();
    await cleanupAllTestData();
    await closePool();
  });

  test("a known person is linked, not created", async ({ request }) => {
    const res = await oktaCallback(request, {
      sub: "e2e-okta-adopted",
      email: KNOWN_EMAIL,
      given_name: "E2E Adopted",
    });
    expect(res.headers().location).toContain("/auth/complete");
    expect(await flag(KNOWN_EMAIL)).toMatchObject({
      shiftboard_id: KNOWN,
      create_volunteer: 0,
    });
    // what the account page reads to unlock world name and email
    const account = await request.get(`/api/volunteers/${KNOWN}/account`, {
      headers: { cookie: buildSessionCookieHeader(KNOWN) },
    });
    expect((await account.json()).isCreated).toBe(false);
  });

  test("someone nobody has heard of is still new", async ({ request }) => {
    const res = await oktaCallback(request, {
      sub: "e2e-okta-new",
      email: NEW_EMAIL,
      given_name: "E2E New",
    });
    expect(res.headers().location).toContain("/auth/complete");
    expect((await flag(NEW_EMAIL)).create_volunteer).toBe(1);
  });

  test("migration 269 corrects the rows already stored wrong", async () => {
    // both stored with create_volunteer = 1; only `stale` is in the mirror
    await insertVolunteer(stale);
    await insertVolunteer(unknown);
    const sql = readFileSync(
      path.resolve(
        __dirname,
        "../../../migrations/269_adopted_not_created.sql"
      ),
      "utf8"
    ).replace(/^--.*$/gm, "");
    const conn = await getPool().getConnection();
    try {
      for (const statement of sql.split(/;\s*$/m)) {
        if (statement.trim()) await conn.query(statement);
      }
    } finally {
      conn.release();
    }
    expect((await flag(stale.email)).create_volunteer).toBe(0);
    expect((await flag(unknown.email)).create_volunteer).toBe(1);
  });
});
