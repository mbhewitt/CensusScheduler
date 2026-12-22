import type { RowDataPacket } from "mysql2";

import type { IResRoleRulePerson } from "@/components/types/roleRules";
import { ROLE_ADMIN_ID, ROLE_SUPER_ADMIN_ID } from "@/constants";
import { actor } from "@/lib/actor";
import { pool } from "lib/database";
import { getCurrentBurnYear } from "lib/sapDb";

// #426: roles earned from the permanent shift record (op_shift_history, #808),
// granted when someone first signs in. "Completed" = checked in and not
// canceled (#771).

// no rule hands out admin
export const NEVER_BY_RULE = [ROLE_SUPER_ADMIN_ID, ROLE_ADMIN_ID];

export interface IJoinRule {
  minCount: number;
  roleId: number;
  shiftCategory: string;
  years: number;
}

const COMPLETED = `h.checked_in AND NOT h.canceled
  AND h.shift_category LIKE ? AND h.burn_year >= ?`;

// One person can hold several Shiftboard ids; ids sharing an email are theirs.
// Only ever called for an address Okta has just verified.
const samePerson = async (shiftboardId: number) => {
  const ids = new Set([shiftboardId]);
  const [own] = await pool.query<RowDataPacket[]>(
    "SELECT email FROM op_volunteers WHERE shiftboard_id=?",
    [shiftboardId]
  );
  const email = own[0]?.email;
  if (!email) return [...ids];
  // sb_pinfo (Shiftboard's address history) is not on every deployment
  for (const table of ["op_volunteers", "sb_pinfo"]) {
    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT shiftboard_id FROM ${table} WHERE email=?`,
        [email]
      );
      for (const r of rows) ids.add(Number(r.shiftboard_id));
    } catch {
      // no such table here
    }
  }
  return [...ids];
};

export const grantJoinRoles = async (shiftboardId: number) => {
  const year = await getCurrentBurnYear();
  if (year === null) return;
  const [rules] = await pool.query<RowDataPacket[]>(
    `SELECT jr.role_id, jr.shift_category, jr.min_count, jr.years
    FROM op_role_join_rule AS jr
    JOIN op_roles AS r ON r.role_id=jr.role_id AND r.delete_role=false
    WHERE jr.role_id NOT IN (?)`,
    [NEVER_BY_RULE]
  );
  if (!rules.length) return;
  const ids = await samePerson(shiftboardId);
  for (const rule of rules) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(DISTINCT h.shift_key) AS shifts FROM op_shift_history AS h
      WHERE h.shiftboard_id IN (?) AND ${COMPLETED}`,
      [ids, rule.shift_category, year - rule.years]
    );
    if (Number(rows[0].shifts) < rule.min_count) continue;
    // IGNORE: a role someone took away stays away
    await pool.query(
      `INSERT IGNORE INTO op_volunteer_roles
        (changed_by, shiftboard_id, role_id, add_role, remove_role)
      VALUES (${actor()}, ?, ?, true, false)`,
      [shiftboardId, rule.role_id]
    );
  }
};

// Dry run: everyone a rule matches today, and what happens to each.
// ponytail: counts each Shiftboard id on its own; at sign-in, ids that share an
// email are added together, so a few more people can qualify then.
export const joinRuleMatches = async (
  rule: IJoinRule
): Promise<IResRoleRulePerson[]> => {
  const year = await getCurrentBurnYear();
  if (year === null) return [];
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT h.shiftboard_id, COUNT(DISTINCT h.shift_key) AS shifts,
      MAX(COALESCE(v.playa_name, h.playa_name)) AS playa_name,
      MAX(COALESCE(v.world_name, h.world_name)) AS world_name,
      MAX(v.okta_id IS NOT NULL) AS signed_in,
      MAX(vr.remove_role=false) AS has_role,
      MAX(vr.remove_role=true) AS removed
    FROM op_shift_history AS h
    LEFT JOIN op_volunteers AS v ON v.shiftboard_id=h.shiftboard_id
    LEFT JOIN op_volunteer_roles AS vr
      ON vr.shiftboard_id=h.shiftboard_id AND vr.role_id=?
    WHERE ${COMPLETED}
    GROUP BY h.shiftboard_id
    HAVING shifts >= ?
    ORDER BY playa_name, world_name`,
    [rule.roleId, rule.shiftCategory, year - rule.years, rule.minCount]
  );
  return rows.map((r) => ({
    name: r.playa_name || r.world_name || `#${r.shiftboard_id}`,
    shiftboardId: Number(r.shiftboard_id),
    shifts: Number(r.shifts),
    status: Number(r.has_role)
      ? "has"
      : Number(r.removed)
        ? "removed"
        : Number(r.signed_in)
          ? "by_hand"
          : "at_sign_in",
  }));
};
