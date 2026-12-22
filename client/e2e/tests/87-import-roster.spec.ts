// #812: the Shiftboard roster (sb_pinfo) becomes app accounts. Synthetic rows.

import { expect, test, type APIRequestContext } from "@playwright/test";
import type { RowDataPacket } from "mysql2/promise";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import { makeTestVolunteer } from "../fixtures/test-data";

const CRON = { authorization: "Bearer e2e-cron-secret-not-for-prod" };
const mail = (who: string) => `e2e-roster-${who}@test.local`;
const account = makeTestVolunteer({
  shiftboardId: 9_000_870,
  playaName: "E2E Has Account",
  worldName: "Has Account",
  email: mail("account"),
  passcode: "8700",
});
// a second account, far from the mirror rows below
const twin = makeTestVolunteer({
  shiftboardId: 9_000_879,
  playaName: "E2E Twin Name",
  worldName: "Twin Name",
  email: mail("twin-name"),
  passcode: "8790",
});
const ROLE_A = 9_000_877;
const ROLE_B = 9_000_878;
const LATE = 9_000_867; // first mirrored after the latest date a row may get
const FRESH = 9_000_871;
const SAME_PERSON = 9_000_872; // an old email of theirs is on `account`
const SHARED_A = 9_000_873;
const SHARED_B = 9_000_874;
const NO_EMAIL = 9_000_875;
const NO_NAME = 9_000_876;
const ALL = [LATE, FRESH, SAME_PERSON, SHARED_A, SHARED_B, NO_EMAIL, NO_NAME];

const run = async (request: APIRequestContext, apply: boolean) =>
  (
    await request.post(`/api/cron/import-roster${apply ? "?apply=1" : ""}`, {
      headers: CRON,
    })
  ).json();

const imported = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT shiftboard_id, playa_name, world_name, email, create_volunteer,
       passcode, okta_id, DATE_FORMAT(created_at, '%Y-%m-%d') AS created_on
     FROM op_volunteers WHERE shiftboard_id IN (?) ORDER BY shiftboard_id`,
    [ALL]
  );
  return rows;
};

test.describe("Shiftboard roster import (#812)", () => {
  test.beforeAll(async () => {
    const db = getPool();
    // sb_pinfo is an ETL mirror, not in the app schema: minimal stand-in
    await db.execute(
      "CREATE TABLE IF NOT EXISTS sb_pinfo (shiftboard_id BIGINT, email VARCHAR(255), valid_from DATETIME, valid_to DATETIME)"
    );
    await db.query(
      `ALTER TABLE sb_pinfo
         ADD COLUMN IF NOT EXISTS first_name VARCHAR(64) NULL,
         ADD COLUMN IF NOT EXISTS last_name VARCHAR(64) NULL,
         ADD COLUMN IF NOT EXISTS playa_name VARCHAR(128) NULL,
         ADD COLUMN IF NOT EXISTS bpguid VARCHAR(64) NULL`
    );
    await cleanupAllTestData();
    await db.execute("DELETE FROM sb_pinfo WHERE shiftboard_id >= 9000000");
    await insertVolunteer(account);
    await insertVolunteer(twin);
    await insertRole(ROLE_A, "E2E Roster Role A");
    await insertRole(ROLE_B, "E2E Roster Role B");
    // [id, email, first, last, playa, valid_from, valid_to]
    await db.query(
      `INSERT INTO sb_pinfo
        (shiftboard_id, email, first_name, last_name, playa_name, valid_from, valid_to)
       VALUES ?`,
      [
        [
          [
            account.shiftboardId,
            account.email,
            "Has",
            "Account",
            "",
            "2019-05-01",
            null,
          ],
          [
            FRESH,
            mail("old"),
            "Fresh",
            "Person",
            "E2E Old Name",
            "2018-03-02",
            "2022-01-01",
          ],
          [
            FRESH,
            mail("fresh"),
            "Fresh",
            "Person",
            "E2E Fresh",
            "2022-01-01",
            null,
          ],
          [
            LATE,
            mail("late"),
            "Late",
            "Person",
            "E2E Late",
            "2026-10-05",
            null,
          ],
          [
            SAME_PERSON,
            account.email,
            "Twin",
            "Person",
            "E2E Twin",
            "2017-01-01",
            "2020-01-01",
          ],
          [
            SAME_PERSON,
            mail("work"),
            "Twin",
            "Person",
            "E2E Twin",
            "2020-01-01",
            null,
          ],
          [SHARED_A, mail("shared"), "Shared", "One", "", "2020-01-01", null],
          [
            SHARED_B,
            mail("shared").toUpperCase(),
            "Shared",
            "Two",
            "",
            "2020-01-01",
            null,
          ],
          [NO_EMAIL, "", "No", "Email", "", "2020-01-01", null],
          [NO_NAME, mail("noname"), "", "", "", "2020-01-01", null],
        ],
      ]
    );
  });

  test.afterAll(async () => {
    await getPool().execute(
      "DELETE FROM sb_pinfo WHERE shiftboard_id >= 9000000"
    );
    await cleanupAllTestData();
    await closePool();
  });

  // the list groups a person's role rows only when they arrive together
  test("two people with one playa name are listed once each", async ({
    request,
  }) => {
    const db = getPool();
    await db.execute(
      "UPDATE op_volunteers SET playa_name = 'E2E Has Account' WHERE shiftboard_id = ?",
      [twin.shiftboardId]
    );
    for (const id of [account.shiftboardId, twin.shiftboardId]) {
      await assignRole(id, ROLE_A);
      await assignRole(id, ROLE_B);
    }
    const list = await (
      await request.get("/api/volunteers/dropdown", {
        headers: { cookie: buildSessionCookieHeader(account.shiftboardId) },
      })
    ).json();
    const mine = list.filter(
      (v: { playaName: string }) => v.playaName === "E2E Has Account"
    );
    expect(mine.map((v: { shiftboardId: number }) => v.shiftboardId)).toEqual([
      account.shiftboardId,
      twin.shiftboardId,
    ]);
  });

  test("needs the cron secret", async ({ request }) => {
    expect((await request.post("/api/cron/import-roster")).status()).toBe(401);
  });

  test("a dry run counts and writes nothing", async ({ request }) => {
    const dry = await run(request, false);
    expect(dry).toEqual({
      applied: false,
      imported: 0,
      roster: 8,
      skipped: {
        alreadyInApp: 1,
        emailOnAnotherAccount: 1,
        emailSharedInShiftboard: 2,
        noEmail: 1,
        noName: 1,
      },
      toImport: 2,
    });
    expect(await imported()).toEqual([]);
  });

  test("apply imports the clear cases, once, without email", async ({
    request,
  }) => {
    const queued = async () => {
      const [rows] = await getPool().query<RowDataPacket[]>(
        "SELECT COUNT(*) AS n FROM op_email_queue"
      );
      return Number(rows[0].n);
    };
    const before = await queued();
    expect((await run(request, true)).imported).toBe(2);
    const [late, row, ...rest] = await imported();
    expect(rest).toEqual([]);
    expect(row).toMatchObject({
      create_volunteer: 0,
      email: mail("fresh"),
      okta_id: null,
      playa_name: "E2E Fresh",
      shiftboard_id: FRESH,
      world_name: "Fresh Person",
    });
    expect(row.passcode).toMatch(/^\d{4}$/);
    // the earliest date the mirror has, and never a recent one
    expect(row.created_on).toBe("2018-03-02");
    expect(late).toMatchObject({
      create_volunteer: 0,
      created_on: "2026-01-01",
      shiftboard_id: LATE,
    });
    expect(await queued()).toBe(before);

    const again = await run(request, true);
    expect(again.imported).toBe(0);
    expect(again.skipped.alreadyInApp).toBe(3);
  });
});
