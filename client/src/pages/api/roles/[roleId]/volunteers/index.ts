import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type {
  IReqRoleVolunteerItem,
  IResRoleVolunteerItem,
} from "@/components/types/roles";
import { ROLE_SUPER_ADMIN_ID } from "@/constants";
import { isAdmin, isSuperAdmin } from "@/lib/authz";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";
import { sendFormInvites } from "@/lib/formInvites";
import { isInt } from "@/lib/setupRules";

const roleVolunteers = async (req: NextApiRequest, res: NextApiResponse) => {
  const { roleId } = req.query;

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all role volunteers
      const [dbRoleVolunteerList] = await pool.query<RowDataPacket[]>(
        `SELECT
          v.playa_name,
          vr.shiftboard_id,
          v.world_name
        FROM op_volunteer_roles AS vr
        JOIN op_volunteers AS v
        ON vr.shiftboard_id=v.shiftboard_id
        AND v.delete_volunteer=false
        JOIN op_roles AS r
        ON r.role_id=vr.role_id
        AND r.role_id=?
        WHERE vr.remove_role=false
        ORDER BY v.playa_name COLLATE utf8mb4_general_ci`,
        [roleId]
      );
      const resRoleVolunteerList = dbRoleVolunteerList.map(
        ({ playa_name, shiftboard_id, world_name }: RowDataPacket) => {
          const resRoleVolunteerItem: IResRoleVolunteerItem = {
            playaName: playa_name,
            shiftboardId: shiftboard_id,
            worldName: world_name,
          };

          return resRoleVolunteerItem;
        }
      );

      return res.status(200).json(resRoleVolunteerList);
    }

    // post
    // ------------------------------------------------------------
    case "POST": {
      // add role volunteer
      const { shiftboardId } = JSON.parse(req.body);
      const [dbRoleVolunteerList] = await pool.query<RowDataPacket[]>(
        `SELECT role_id
        FROM op_volunteer_roles
        WHERE role_id=?
        AND shiftboard_id=?`,
        [roleId, shiftboardId]
      );
      const [dbRoleVolunteerFirst] = dbRoleVolunteerList;

      // if role volunteer row exists
      // then update role volunteer row
      if (dbRoleVolunteerFirst) {
        await pool.query<RowDataPacket[]>(
          `UPDATE op_volunteer_roles
          SET
            changed_by = ${actor()}, add_role=true,
            remove_role=false
          WHERE role_id=?
          AND shiftboard_id=?`,
          [roleId, shiftboardId]
        );
        // else insert role volunteer row
      } else {
        await pool.query(
          `INSERT INTO op_volunteer_roles (
            changed_by, add_role,
            remove_role,
            role_id,
            shiftboard_id
          )
          VALUES (${actor()}, true, false, ?, ?)`,
          [roleId, shiftboardId]
        );
      }

      // #844: an invite role for a published form sends its invite email
      await sendFormInvites({
        roleId: Number(roleId),
        shiftboardId: Number(shiftboardId),
      });

      return res.status(201).json({
        statusCode: 201,
        message: "Created",
      });
    }

    // delete
    // ------------------------------------------------------------
    case "DELETE": {
      // remove role volunteer
      const { shiftboardId }: IReqRoleVolunteerItem = JSON.parse(req.body);

      await pool.query<RowDataPacket[]>(
        `UPDATE op_volunteer_roles
        SET
          changed_by = ${actor()}, add_role=false,
          remove_role=true
        WHERE role_id=?
        AND shiftboard_id=?`,
        [roleId, shiftboardId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // default
    // ------------------------------------------------------------
    default: {
      // send error message
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

// Server-side authorization (was previously unguarded — anyone logged in could
// grant ANY role, incl. SuperAdmin, to anyone = privilege escalation, #595).
// Rule (Mew 2026-08-05): granting/revoking the SuperAdmin role requires
// SuperAdmin; granting/revoking any other role requires Admin. Reads (GET)
// require Admin.
export default withAuth(async (req, res, session) => {
  const roleId = Number(req.query.roleId);
  const needsSuperAdmin = roleId === ROLE_SUPER_ADMIN_ID;
  const allowed = needsSuperAdmin
    ? await isSuperAdmin(session.shiftboardId)
    : await isAdmin(session.shiftboardId);
  if (!allowed) {
    return res.status(403).json({
      statusCode: 403,
      message: needsSuperAdmin
        ? "Super admin role required"
        : "Admin role required",
    });
  }
  if (
    (req.method === "POST" || req.method === "DELETE") &&
    !isInt(JSON.parse(req.body).shiftboardId)
  ) {
    return res
      .status(400)
      .json({ statusCode: 400, message: "Bad request body" });
  }
  // Lockout guard (#45, Mew 2026-08-05): a super-admin may not remove the
  // SuperAdmin role from themselves, nor remove the LAST super-admin — either
  // would risk locking everyone out of super-admin.
  if (needsSuperAdmin && req.method === "DELETE") {
    const { shiftboardId: targetId } = JSON.parse(req.body);
    if (Number(targetId) === session.shiftboardId) {
      return res.status(403).json({
        statusCode: 403,
        message: "You can't remove your own Super admin role",
      });
    }
    const [superAdminRows] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS count
       FROM op_volunteer_roles
       WHERE role_id = ? AND remove_role = false`,
      [ROLE_SUPER_ADMIN_ID]
    );
    if ((superAdminRows[0]?.count ?? 0) <= 1) {
      return res.status(403).json({
        statusCode: 403,
        message: "Can't remove the last Super admin",
      });
    }
  }
  return roleVolunteers(req, res);
});
