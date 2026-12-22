// #426: roles earned from shift history, against the real database.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import type { RowDataPacket } from "mysql2";

process.env.SESSION_SECRET ??= "test-secret";

import { pool } from "../../lib/database";
import { getCurrentBurnYear } from "../../lib/sapDb";
import { grantJoinRoles, joinRuleMatches } from "../../src/lib/roleJoinRules";

const ROLE = 9_100_426;
const [MAIN, OLD_ID, OTHER] = [9_100_001, 9_100_002, 9_100_003];
const CATEGORY = "E2E Join Sampling";
const EMAIL = "unit-join@test.local";
let year = 0;

const clean = async () => {
  for (const sql of [
    "DELETE FROM op_volunteer_roles WHERE role_id=?",
    "DELETE FROM op_role_join_rule WHERE role_id=?",
    "DELETE FROM op_roles WHERE role_id=?",
  ]) {
    await pool.query(sql, [ROLE]);
  }
  await pool.query("DELETE FROM op_shift_history WHERE shiftboard_id IN (?)", [
    [MAIN, OLD_ID, OTHER],
  ]);
  await pool.query("DELETE FROM op_volunteers WHERE shiftboard_id IN (?)", [
    [MAIN, OLD_ID, OTHER],
  ]);
};
const volunteer = (id: number, email: string) =>
  pool.query(
    "INSERT INTO op_volunteers (shiftboard_id, playa_name, world_name, email) VALUES (?, ?, ?, ?)",
    [id, `Unit ${id}`, `Unit ${id}`, email]
  );
let signup = 9_100_000;
const worked = (
  id: number,
  burnYear: number,
  { canceled = false, checkedIn = true, category = CATEGORY } = {}
) =>
  pool.query(
    `INSERT INTO op_shift_history
      (source, source_id, burn_year, shiftboard_id, date, start_time,
       shift_category, shift_name, shift_key, canceled, checked_in)
    VALUES ('app', ?, ?, ?, '2025-08-25', '2025-08-25 10:00:00', ?, 'Unit', ?, ?, ?)`,
    [++signup, burnYear, id, category, `unit|${signup}`, canceled, checkedIn]
  );
const roleRow = async (id: number) =>
  (
    await pool.query<RowDataPacket[]>(
      "SELECT remove_role FROM op_volunteer_roles WHERE shiftboard_id=? AND role_id=?",
      [id, ROLE]
    )
  )[0][0];

before(async () => {
  year = (await getCurrentBurnYear()) ?? 0;
  await clean();
  await pool.query(
    "INSERT INTO op_roles (role_id, role) VALUES (?, 'E2E Join Role')",
    [ROLE]
  );
  await pool.query(
    "INSERT INTO op_role_join_rule (role_id, shift_category, min_count, years) VALUES (?, '%Join Sampling', 2, 5)",
    [ROLE]
  );
  await volunteer(MAIN, EMAIL);
  await volunteer(OLD_ID, EMAIL);
  await volunteer(OTHER, "unit-other@test.local");
});

after(async () => {
  await clean();
  await pool.end();
});

test("only checked-in, not canceled, recent, matching shifts count", async (t) => {
  if (!year) return t.skip("no dates loaded");
  await worked(OTHER, year - 1);
  await worked(OTHER, year - 1, { canceled: true });
  await worked(OTHER, year - 1, { checkedIn: false });
  await worked(OTHER, year - 6);
  await worked(OTHER, year - 1, { category: "E2E Join Sampling Training" });
  await grantJoinRoles(OTHER);
  assert.equal(await roleRow(OTHER), undefined);
});

test("shifts under another id with the same email add up", async (t) => {
  if (!year) return t.skip("no dates loaded");
  await worked(MAIN, year - 1);
  await worked(OLD_ID, year - 2);
  await grantJoinRoles(MAIN);
  assert.equal((await roleRow(MAIN))?.remove_role, 0);
});

test("a role that was taken away stays away", async (t) => {
  if (!year) return t.skip("no dates loaded");
  await pool.query(
    "UPDATE op_volunteer_roles SET remove_role=true, add_role=false WHERE shiftboard_id=? AND role_id=?",
    [MAIN, ROLE]
  );
  await grantJoinRoles(MAIN);
  assert.equal((await roleRow(MAIN))?.remove_role, 1);
});

test("dry run says who matches and what happens to them", async (t) => {
  if (!year) return t.skip("no dates loaded");
  await worked(OTHER, year);
  const matches = await joinRuleMatches({
    minCount: 2,
    roleId: ROLE,
    shiftCategory: "%Join Sampling",
    years: 5,
  });
  assert.deepEqual(
    matches.map((m) => [m.shiftboardId, m.shifts, m.status]),
    [[OTHER, 2, "at_sign_in"]]
  );
});
