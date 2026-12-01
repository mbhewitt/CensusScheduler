import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import {
  GRANTEE_TYPES,
  isPermission,
  PERMISSIONS,
  PLACES,
  RELATIONSHIPS,
  SUBJECTS,
} from "@/lib/permissions.logic";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/permissions — the /permissions page (#940 R12, #804). Needs
// permissions:manage (Admins always have it, a hard rule in can()).
//   GET                                   → grants, windows, roles, includes
//   POST   { grant: {...} }               → add a grant
//   POST   { include: { roleId, includedRoleId } } → a role includes another
//   DELETE ?grantId= | ?roleId=&includedRoleId=
// Rows are system-versioned, so every change keeps its history.
const one = <T extends string>(list: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (list as readonly string[]).includes(v);

const permissions = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (
    !(await can(session, "permissions:manage", {
      onPlaya: isOnPlayaRequest(req.cookies),
    }))
  ) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }

  if (req.method === "GET") {
    const [[grants], [windows], [roles], [includes]] = await Promise.all([
      pool.query<RowDataPacket[]>(
        `SELECT grant_id, permission, grantee_type, grantee_id, relationship,
           subject, window_key, place
         FROM op_permission_grant ORDER BY permission, grant_id`
      ),
      pool.query<RowDataPacket[]>(
        "SELECT window_key, label FROM op_time_window ORDER BY window_key"
      ),
      pool.query<RowDataPacket[]>(
        `SELECT role_id, role FROM op_roles WHERE NOT delete_role
         ORDER BY role COLLATE utf8mb4_general_ci`
      ),
      pool.query<RowDataPacket[]>(
        "SELECT role_id, included_role_id FROM op_role_include"
      ),
    ]);
    return res.status(200).json({
      catalog: PERMISSIONS,
      grants: grants.map((g) => ({
        granteeId: g.grantee_id === null ? null : Number(g.grantee_id),
        granteeType: g.grantee_type,
        id: Number(g.grant_id),
        permission: g.permission,
        place: g.place,
        relationship: g.relationship,
        subject: g.subject,
        windowKey: g.window_key,
      })),
      includes: includes.map((i) => ({
        includedRoleId: Number(i.included_role_id),
        roleId: Number(i.role_id),
      })),
      roles: roles.map((r) => ({ id: Number(r.role_id), name: r.role })),
      windows: windows.map((w) => ({ key: w.window_key, label: w.label })),
    });
  }

  if (req.method === "POST") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    const g = body?.grant;
    if (g) {
      const roleOk =
        g.granteeType !== "role" ||
        (Number.isInteger(g.granteeId) &&
          (
            await pool.query<RowDataPacket[]>(
              "SELECT 1 FROM op_roles WHERE role_id = ? AND NOT delete_role",
              [g.granteeId]
            )
          )[0].length > 0);
      const windowOk =
        g.windowKey === null ||
        (typeof g.windowKey === "string" &&
          (
            await pool.query<RowDataPacket[]>(
              "SELECT 1 FROM op_time_window WHERE window_key = ?",
              [g.windowKey]
            )
          )[0].length > 0);
      if (
        !isPermission(g.permission) ||
        !one(GRANTEE_TYPES, g.granteeType) ||
        !one(RELATIONSHIPS, g.relationship) ||
        !one(SUBJECTS, g.subject) ||
        !one(PLACES, g.place) ||
        !roleOk ||
        !windowOk
      ) {
        return res.status(400).json({ statusCode: 400, message: "Bad grant" });
      }
      await pool.query(
        `INSERT INTO op_permission_grant (permission, grantee_type, grantee_id,
           relationship, subject, window_key, place, changed_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ${actor()})`,
        [
          g.permission,
          g.granteeType,
          g.granteeType === "role" ? g.granteeId : null,
          g.relationship,
          g.subject,
          g.windowKey,
          g.place,
        ]
      );
      return res.status(201).json({ statusCode: 201, message: "Added" });
    }
    const inc = body?.include;
    if (
      inc &&
      Number.isInteger(inc.roleId) &&
      Number.isInteger(inc.includedRoleId) &&
      inc.roleId !== inc.includedRoleId
    ) {
      await pool.query(
        `INSERT IGNORE INTO op_role_include (role_id, included_role_id, changed_by)
         VALUES (?, ?, ${actor()})`,
        [inc.roleId, inc.includedRoleId]
      );
      return res.status(201).json({ statusCode: 201, message: "Added" });
    }
    return res.status(400).json({ statusCode: 400, message: "Bad request" });
  }

  if (req.method === "DELETE") {
    // stamp who removed it on the closing version, then remove
    if (req.query.grantId) {
      const id = Number(req.query.grantId);
      await pool.query(
        `UPDATE op_permission_grant SET changed_by = ${actor()} WHERE grant_id = ?`,
        [id]
      );
      await pool.query("DELETE FROM op_permission_grant WHERE grant_id = ?", [
        id,
      ]);
    } else {
      const ids = [Number(req.query.roleId), Number(req.query.includedRoleId)];
      await pool.query(
        `UPDATE op_role_include SET changed_by = ${actor()}
         WHERE role_id = ? AND included_role_id = ?`,
        ids
      );
      await pool.query(
        "DELETE FROM op_role_include WHERE role_id = ? AND included_role_id = ?",
        ids
      );
    }
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }

  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
};

export default withAuth(permissions);
