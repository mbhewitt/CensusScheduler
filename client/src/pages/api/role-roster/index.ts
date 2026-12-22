import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResRoleRosterItem } from "@/components/types/roleRoster";
import { ROLE_ADMIN_ID, ROLE_SUPER_ADMIN_ID } from "@/constants";
import { actor } from "@/lib/actor";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// #588: roles granted by email at login (op_role_grant_roster, read by the
// Okta callback). Emails are personal data: super admin only, never in a URL or
// a log line.

// A mistyped address must never be able to hand out the admin role.
const NEVER = [ROLE_SUPER_ADMIN_ID, ROLE_ADMIN_ID];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const bodyOf = (req: NextApiRequest) => {
  try {
    const { email, roleId } = JSON.parse(req.body) ?? {};
    return {
      email: typeof email === "string" ? email.trim().toLowerCase() : "",
      roleId: Number(roleId),
    };
  } catch {
    return { email: "", roleId: NaN };
  }
};
const bad = (res: NextApiResponse, message: string) =>
  res.status(400).json({ statusCode: 400, message });

const roster = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET": {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT LOWER(rg.email) AS email, rg.role_id, r.role,
          MAX(v.shiftboard_id IS NOT NULL) AS has_account,
          MAX(vr.shiftboard_id IS NOT NULL) AS has_role
        FROM op_role_grant_roster AS rg
        LEFT JOIN op_roles AS r ON r.role_id=rg.role_id AND r.delete_role=false
        LEFT JOIN op_volunteers AS v
          ON LOWER(v.email)=LOWER(rg.email) AND v.delete_volunteer=false
        LEFT JOIN op_volunteer_roles AS vr
          ON vr.shiftboard_id=v.shiftboard_id AND vr.role_id=rg.role_id
          AND vr.remove_role=false
        GROUP BY rg.email, rg.role_id, r.role
        ORDER BY email, r.role`
      );
      const items: IResRoleRosterItem[] = rows.map((r) => ({
        email: String(r.email),
        hasAccount: Boolean(r.has_account),
        hasRole: Boolean(r.has_role),
        roleId: Number(r.role_id),
        roleName: r.role ?? `Deleted role ${r.role_id}`,
      }));
      return res.status(200).json(items);
    }

    case "POST": {
      const { email, roleId } = bodyOf(req);
      if (email.length > 255 || !EMAIL.test(email)) {
        return bad(res, "Enter a valid email address.");
      }
      if (NEVER.includes(roleId)) {
        return bad(res, "Admin can't be granted by email.");
      }
      const [role] = await pool.query<RowDataPacket[]>(
        "SELECT 1 FROM op_roles WHERE role_id=? AND delete_role=false",
        [roleId || 0]
      );
      if (!role.length) return bad(res, "Unknown role.");
      await pool.query(
        `INSERT INTO op_role_grant_roster (changed_by, email, role_id)
        VALUES (${actor()}, ?, ?)
        ON DUPLICATE KEY UPDATE changed_by=VALUES(changed_by)`,
        [email, roleId]
      );
      return res.status(201).json({ statusCode: 201, message: "Created" });
    }

    case "DELETE": {
      const { email, roleId } = bodyOf(req);
      if (!email || !roleId) return bad(res, "Unknown entry.");
      const where = "WHERE LOWER(email)=? AND role_id=?";
      // the history row records who removed it
      await pool.query(
        `UPDATE op_role_grant_roster SET changed_by=${actor()} ${where}`,
        [email, roleId]
      );
      await pool.query(`DELETE FROM op_role_grant_roster ${where}`, [
        email,
        roleId,
      ]);
      return res.status(200).json({ statusCode: 200, message: "OK" });
    }

    default: {
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    }
  }
};

export default withSuperAdmin(async (req, res) => {
  try {
    await roster(req, res);
  } catch (error) {
    // a database error object carries the statement, addresses and all
    console.error("role roster failed", (error as { code?: string }).code);
    res.status(500).json({ statusCode: 500, message: "Database error" });
  }
});
