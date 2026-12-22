import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqRoleItem, IResRoleRowItem } from "@/components/types/roles";
import { isFormEditor } from "@/lib/authz";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { PROTECTED_ROLE_IDS, ROLE_BEHAVIORAL_STANDARDS_ID } from "@/constants";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const roles = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { roleId } = req.query;
  if (req.method !== "GET" && PROTECTED_ROLE_IDS.includes(Number(roleId))) {
    return res
      .status(403)
      .json({ statusCode: 403, message: "Built-in roles can't be changed" });
  }

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // #852: as the role list; every volunteer's Behavioral Standards page
      // reads that one role
      if (
        Number(roleId) !== ROLE_BEHAVIORAL_STANDARDS_ID &&
        !(await isFormEditor(session.shiftboardId))
      ) {
        return res.status(403).json({ statusCode: 403, message: "Forbidden" });
      }
      // get role
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          discord,
          display,
          role,
          role_id
        FROM op_roles
        WHERE role_id=?`,
        [roleId]
      );
      const [resRoleFirst] = dbRoleList.map(
        ({ discord, display, role, role_id }: RowDataPacket) => {
          const resRoleItem: IResRoleRowItem = {
            discord: Boolean(discord),
            display: Boolean(display),
            id: role_id,
            name: role,
          };

          return resRoleItem;
        }
      );

      return res.status(200).json(resRoleFirst);
    }

    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update role
      const { name }: IReqRoleItem = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(name)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name is required." });
      }

      await pool.query<RowDataPacket[]>(
        `UPDATE op_roles
        SET
          changed_by = ${actor()}, role=?,
          update_role=true
        WHERE role_id=?`,
        [name, roleId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // delete
    // ------------------------------------------------------------
    case "DELETE": {
      // the dialog blocks this; same check server-side so a direct call
      // can't orphan live rows under a deleted parent (#876)
      const [dbInUse] = await pool.query<RowDataPacket[]>(
        `SELECT 1 FROM op_volunteer_roles WHERE role_id=? AND remove_role=false LIMIT 1`,
        [roleId]
      );
      if (dbInUse.length > 0) {
        return res.status(409).json({
          statusCode: 409,
          message:
            "Volunteers still have this role. Remove it from them first.",
        });
      }
      // delete role
      await pool.query<RowDataPacket[]>(
        `UPDATE op_roles
        SET changed_by = ${actor()}, delete_role=true
        WHERE role_id=?`,
        [roleId]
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

export default withWriteGuard(roles, "superadmin", { draft: true });
