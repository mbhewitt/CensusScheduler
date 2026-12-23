import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.SESSION_SECRET ??= "test-secret";

import type { RowDataPacket } from "mysql2";

import { pool } from "../../lib/database";
import { buildSessionCookie, readSessionFromRequest } from "../../src/lib/session";
import dustConnect from "../../src/pages/api/dust";
import {
  ERASED_NAME,
  EraseRefused,
  eraseVolunteer,
} from "../../src/lib/eraseVolunteer";

// #209: after an erase, no table (current rows or history) holds the person's
// id, name or email; finished shifts stay under a nameless stand-in; and
// other people's history survives.
const ID = 9_063_001;
const OTHER = 9_063_002;
const ADMIN = 9_063_003;
const BASE = 9_063_100; // category, shift, position type, ...
const NAME = "Erase Me Unittest";
const EMAIL = "erase-me@example.invalid";

const q = async (sql: string, params: unknown[] = []) =>
  (await pool.query<RowDataPacket[]>(sql, params))[0];

const cleanUp = async () => {
  const ids = [ID, OTHER, ADMIN];
  const stand = await q(
    "SELECT DISTINCT shiftboard_id AS id FROM op_volunteer_shifts WHERE time_position_id IN (?)",
    [[BASE + 1, BASE + 2]]
  );
  ids.push(...stand.map((r) => Number(r.id)));
  await q("DELETE FROM op_volunteer_shifts WHERE time_position_id IN (?)", [
    [BASE + 1, BASE + 2],
  ]);
  for (const table of [
    "op_volunteer_roles",
    "op_form_responses",
    "op_access_log",
    "op_game_progress",
    "op_shift_history",
    "op_account_erasures",
    "op_volunteers",
  ])
    await q(`DELETE FROM ${table} WHERE shiftboard_id IN (?)`, [ids]);
  await q("DELETE FROM op_messages WHERE email = ?", [EMAIL]);
  await q("DELETE FROM op_email_queue WHERE subject LIKE '%Erase test%'");
  await q("DELETE FROM op_shift_time_position WHERE time_position_id IN (?)", [
    [BASE + 1, BASE + 2],
  ]);
  await q("DELETE FROM op_shift_times WHERE shift_times_id IN (?)", [
    [BASE + 1, BASE + 2],
  ]);
  await q("DELETE FROM op_shift_name WHERE shift_name_id = ?", [BASE]);
  await q("DELETE FROM op_position_type WHERE position_type_id = ?", [BASE]);
  await q("DELETE FROM op_shift_category WHERE shift_category_id = ?", [BASE]);
};

before(async () => {
  await cleanUp();
  await q(
    "INSERT INTO op_shift_category (shift_category_id, shift_category, department, create_category) VALUES (?, 'Erase test', 'Test', 1)",
    [BASE]
  );
  await q(
    "INSERT INTO op_shift_name (shift_name_id, shift_name, shift_category_id, create_shift) VALUES (?, 'Erase test', ?, 1)",
    [BASE, BASE]
  );
  await q(
    "INSERT INTO op_position_type (position_type_id, position, critical, create_position) VALUES (?, 'Erase test', 1, 1)",
    [BASE]
  );
  // one shift long over, one far ahead
  for (const [id, year] of [
    [BASE + 1, 2020],
    [BASE + 2, 2035],
  ]) {
    await q(
      "INSERT INTO op_shift_times (shift_times_id, shift_name_id, start_time, end_time, add_shift_time) VALUES (?, ?, ?, ?, 1)",
      [id, BASE, `${year}-01-01 09:00`, `${year}-01-01 11:00`]
    );
    await q(
      "INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, add_time_position) VALUES (?, ?, ?, 4, 1)",
      [id, id, BASE]
    );
  }
  for (const [id, name, email] of [
    [ID, NAME, EMAIL],
    [OTHER, "Keep Me Unittest", "keep-me@example.invalid"],
    [ADMIN, "Admin Unittest", "admin-unittest@example.invalid"],
  ])
    await q(
      "INSERT INTO op_volunteers (shiftboard_id, playa_name, world_name, email, passcode, create_volunteer) VALUES (?, ?, ?, ?, '1234', 1)",
      [id, name, name, email]
    );
  await q(
    "INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES (?, 1, 1)",
    [ADMIN]
  );
  for (const v of [ID, OTHER]) {
    // something to find in the history of each
    await q("UPDATE op_volunteers SET location = ? WHERE shiftboard_id = ?", [
      `camp of ${v}`,
      v,
    ]);
    for (const tp of [BASE + 1, BASE + 2])
      await q(
        "INSERT INTO op_volunteer_shifts (shiftboard_id, time_position_id, checked_in, notes, rating, add_shift) VALUES (?, ?, 1, 'note', 4, 1)",
        [v, tp]
      );
    await q(
      "INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES (?, 1000012, 1)",
      [v]
    );
  }
  await q(
    "INSERT INTO op_messages (name, email, message, `to`, wants_reply) VALUES (?, ?, 'hello', 'x', 0)",
    [NAME, EMAIL]
  );
});

after(async () => {
  await cleanUp();
  await pool.end();
});

test("an Admin, or nobody, is refused and nothing changes", async () => {
  await assert.rejects(eraseVolunteer(ADMIN), EraseRefused);
  await assert.rejects(eraseVolunteer(9_063_999), EraseRefused);
  const rows = await q(
    "SELECT playa_name FROM op_volunteers WHERE shiftboard_id = ?",
    [ADMIN]
  );
  assert.equal(rows[0].playa_name, "Admin Unittest");
});

// a signed-in request, as the browser would send it
const cookiesOf = (id: number) => {
  const value = buildSessionCookie(id).split(";")[0].split("=").slice(1);
  return { "census-session": value.join("=") };
};
const signedIn = async (id: number) =>
  (await readSessionFromRequest({
    cookies: cookiesOf(id),
    headers: {},
  } as never)) !== null;

// where the Dust connect hop sends this session: to Dust with a token, or to
// sign in
const dustFor = async (id: number) => {
  let location = "";
  const res = {
    redirect: (url: string) => (location = url),
    send: () => res,
    status: () => res,
  };
  await dustConnect(
    {
      cookies: cookiesOf(id),
      method: "GET",
      query: { dust_redirect: "https://dust.events/x" },
    } as never,
    res as never
  );
  return location;
};

test("an address another account also uses is left alone", async () => {
  const [A, B] = [ID + 10, ID + 11];
  const shared = "shared-unittest@example.invalid";
  await q("DELETE FROM op_volunteers WHERE shiftboard_id IN (?)", [[A, B]]);
  for (const id of [A, B])
    await q(
      "INSERT INTO op_volunteers (shiftboard_id, playa_name, email, create_volunteer) VALUES (?, 'Sharer', ?, 1)",
      [id, shared]
    );
  await q("INSERT INTO op_messages (email, message) VALUES (?, 'hi')", [shared]);
  await eraseVolunteer(A);
  assert.equal(
    (await q("SELECT 1 FROM op_messages WHERE email = ?", [shared])).length,
    1
  );
  await q("DELETE FROM op_messages WHERE email = ?", [shared]);
  await q("DELETE FROM op_volunteers WHERE shiftboard_id = ?", [B]);
  await q("DELETE FROM op_account_erasures WHERE shiftboard_id = ?", [A]);
});

test("erases the person, keeps the finished shift and others' history", async () => {
  const historyOf = async (id: number) =>
    (
      await q(
        "SELECT COUNT(*) AS n FROM op_volunteers FOR SYSTEM_TIME ALL WHERE shiftboard_id = ?",
        [id]
      )
    )[0].n;
  const otherHistory = await historyOf(OTHER);
  assert.equal(await signedIn(ID), true);

  const { warnings } = await eraseVolunteer(ID);
  assert.deepEqual(warnings, []);

  for (const table of [
    "op_volunteers",
    "op_volunteer_shifts",
    "op_volunteer_roles",
  ]) {
    const rows = await q(
      `SELECT * FROM ${table} FOR SYSTEM_TIME ALL WHERE shiftboard_id = ?`,
      [ID]
    );
    assert.equal(rows.length, 0, `${table} still has the id`);
  }
  const named = await q(
    "SELECT 1 FROM op_volunteers FOR SYSTEM_TIME ALL WHERE playa_name = ? OR email = ?",
    [NAME, EMAIL]
  );
  assert.equal(named.length, 0, "name or email survives in history");
  assert.equal(
    (await q("SELECT 1 FROM op_messages WHERE email = ?", [EMAIL])).length,
    0
  );

  const kept = await q(
    `SELECT vs.checked_in, vs.notes, vs.rating, vs.time_position_id, v.playa_name,
       v.email, v.passcode, v.delete_volunteer
     FROM op_volunteer_shifts AS vs
     JOIN op_volunteers AS v ON v.shiftboard_id = vs.shiftboard_id
     WHERE vs.time_position_id IN (?) AND vs.shiftboard_id <> ?`,
    [[BASE + 1, BASE + 2], OTHER]
  );
  assert.equal(kept.length, 1, "the finished shift only");
  assert.equal(kept[0].time_position_id, BASE + 1);
  assert.equal(kept[0].playa_name, ERASED_NAME);
  assert.deepEqual(
    [kept[0].checked_in, kept[0].notes, kept[0].rating, kept[0].email],
    [1, null, null, null]
  );
  assert.equal(kept[0].passcode, null);
  assert.equal(kept[0].delete_volunteer, 1);

  // the coordinators hear a critical slot opened (the future one), unnamed
  const mail = await q(
    "SELECT body_text FROM op_email_queue WHERE subject LIKE '%Erase test%'"
  );
  assert.equal(mail.length, 1);
  assert.match(mail[0].body_text, /a deleted account/);
  assert.doesNotMatch(mail[0].body_text, /Erase Me/);

  assert.equal(await historyOf(OTHER), otherHistory);
  // nothing left behind says who the stand-in was
  assert.equal(
    (
      await q(
        "SELECT 1 FROM op_volunteer_shifts FOR SYSTEM_TIME ALL WHERE time_position_id = ? AND shiftboard_id <> ? AND changed_by = ?",
        [BASE + 1, OTHER, ID]
      )
    ).length,
    0
  );
  // the session still signed in as the erased account is refused
  assert.equal(await signedIn(ID), false);
  assert.equal(await signedIn(OTHER), true);
  assert.match(await dustFor(ID), /^\/api\/auth\/okta/);
  assert.match(await dustFor(OTHER), /token=/);
  await assert.rejects(eraseVolunteer(ID), EraseRefused);

  // and an account that exists again (signed up anew) is not
  await q(
    "INSERT INTO op_volunteers (shiftboard_id, playa_name, create_volunteer) VALUES (?, 'Back again', 1)",
    [ID]
  );
  assert.equal(await signedIn(ID), true);
});

test("a role changed elsewhere while it runs does not fail the erase", async () => {
  const [A, B] = [ID + 20, ID + 21];
  for (const table of ["op_volunteer_roles", "op_volunteers"])
    await q(`DELETE FROM ${table} WHERE shiftboard_id IN (?)`, [[A, B]]);
  for (const id of [A, B])
    await q(
      "INSERT INTO op_volunteers (shiftboard_id, playa_name, create_volunteer) VALUES (?, 'Busy', 1)",
      [id]
    );
  await q(
    "INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES (?, 1000012, 1)",
    [B]
  );
  const other = await pool.getConnection();
  await other.query("BEGIN");
  await other.query(
    "UPDATE op_volunteer_roles SET remove_role = 1 WHERE shiftboard_id = ?",
    [B]
  );
  const erased = eraseVolunteer(A);
  // long enough for the erase to be waiting on that row
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await other.query("COMMIT");
  other.release();
  await erased;
  await q("DELETE FROM op_volunteer_roles WHERE shiftboard_id = ?", [B]);
  await q("DELETE FROM op_volunteers WHERE shiftboard_id = ?", [B]);
  await q("DELETE FROM op_account_erasures WHERE shiftboard_id = ?", [A]);
});
