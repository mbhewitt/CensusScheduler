import type { RowDataPacket } from "mysql2";
import type { Pool, PoolConnection } from "mysql2/promise";

import { PROTECTED_ROLE_IDS } from "@/constants";
import { actor } from "@/lib/actor";
import { isSuperAdmin } from "@/lib/authz";
import { pool } from "lib/database";

// #807: roles given to whoever is assigned to a position.

export const grantRoleIds = async (positionId: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT role_id FROM op_position_grant_roles WHERE position_type_id = ?",
    [positionId]
  );
  return rows.map((r) => Number(r.role_id));
};

// Why the save must be refused, or null. A position that gives a role hands out
// access, so changing the list takes Admin, like the role's own volunteer
// list; anyone else who edits positions can save the rest.
export async function grantRolesProblem(
  actorShiftboardId: number,
  positionId: number | null,
  ids: unknown
): Promise<{ statusCode: number; message: string } | null> {
  if (ids === undefined) return null;
  const bad = { statusCode: 400, message: "That role can't be given." };
  if (!Array.isArray(ids) || !ids.every(Number.isInteger)) return bad;
  const current = positionId === null ? [] : await grantRoleIds(positionId);
  const added = ids.filter((id) => !current.includes(id));
  if (!added.length && current.every((id) => ids.includes(id))) return null;
  if (!(await isSuperAdmin(actorShiftboardId))) {
    return {
      statusCode: 403,
      message: "Only an Admin can change the roles a position gives.",
    };
  }
  if (!added.length) return null;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT role_id FROM op_roles
     WHERE delete_role = false AND role_id IN (?) AND role_id NOT IN (?)`,
    [added, PROTECTED_ROLE_IDS]
  );
  return rows.length === new Set(added).size ? null : bad;
}

// undefined = leave the list alone
export async function savePositionGrantRoles(
  positionId: number,
  ids: number[] | undefined
) {
  if (ids === undefined) return;
  const keep = ids.length ? ids : [0];
  const gone = "WHERE position_type_id = ? AND role_id NOT IN (?)";
  // stamp first, so the row's history says who removed it
  await pool.query(
    `UPDATE op_position_grant_roles SET changed_by = ${actor()} ${gone}`,
    [positionId, keep]
  );
  await pool.query(`DELETE FROM op_position_grant_roles ${gone}`, [
    positionId,
    keep,
  ]);
  for (const id of ids) {
    await pool.query(
      `INSERT IGNORE INTO op_position_grant_roles
         (position_type_id, role_id, changed_by)
       VALUES (?, ?, ${actor()})`,
      [positionId, id]
    );
  }
}

// Give the signed-up position's roles. True if it gives any.
export async function grantPositionRoles(
  db: Pool | PoolConnection,
  shiftboardId: number,
  timePositionId: number
) {
  const [roles] = await db.query<RowDataPacket[]>(
    `SELECT g.role_id
     FROM op_position_grant_roles AS g
     JOIN op_shift_time_position AS stp
       ON stp.position_type_id = g.position_type_id
     JOIN op_roles AS r ON r.role_id = g.role_id AND r.delete_role = false
     WHERE stp.time_position_id = ? AND g.role_id NOT IN (?)`,
    [timePositionId, PROTECTED_ROLE_IDS]
  );
  for (const { role_id } of roles) {
    // changed_by first: it has to see remove_role as it was
    await db.query(
      `INSERT INTO op_volunteer_roles
         (changed_by, shiftboard_id, role_id, add_role, remove_role)
       VALUES (${actor()}, ?, ?, true, false)
       ON DUPLICATE KEY UPDATE
         changed_by = IF(remove_role, VALUES(changed_by), changed_by),
         add_role = true,
         remove_role = false`,
      [shiftboardId, role_id]
    );
  }
  return roles.length > 0;
}

// Why the "also enroll in" link must be refused, or null. Linking to a position
// that gives roles hands out access, so that takes Admin too.
export async function enrollProblem(
  actorShiftboardId: number,
  positionId: number | null,
  enrollId: unknown
): Promise<{ statusCode: number; message: string } | null> {
  if (enrollId === undefined || enrollId === null) return null;
  const bad = { statusCode: 400, message: "Unknown training position." };
  if (!Number.isInteger(enrollId) || enrollId === positionId) return bad;
  const [[target]] = await pool.query<RowDataPacket[]>(
    `SELECT pt.position_type_id,
       EXISTS (SELECT 1 FROM op_position_grant_roles AS g
         WHERE g.position_type_id = pt.position_type_id) AS gives_roles,
       (SELECT enroll_position_id FROM op_position_type
         WHERE position_type_id = ?) AS current
     FROM op_position_type AS pt
     WHERE pt.position_type_id = ? AND NOT pt.delete_position`,
    [positionId ?? 0, enrollId]
  );
  if (!target) return bad;
  if (
    target.gives_roles &&
    Number(target.current) !== enrollId &&
    !(await isSuperAdmin(actorShiftboardId))
  ) {
    return {
      statusCode: 403,
      message: "Only an Admin can link to a position that gives roles.",
    };
  }
  return null;
}
