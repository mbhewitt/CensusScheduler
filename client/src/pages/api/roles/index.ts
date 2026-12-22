import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IResRoleRowItem } from "@/components/types/roles";
import { isFormEditor } from "@/lib/authz";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { generateId } from "@/utils/generateId";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const roles = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // #852: roles are for Admins; form editors pick a form's roles
      if (!(await isFormEditor(session.shiftboardId))) {
        return res.status(403).json({ statusCode: 403, message: "Forbidden" });
      }
      // get all roles
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          discord,
          display,
          role,
          role_id
        FROM op_roles
        WHERE delete_role=false
        ORDER BY role COLLATE utf8mb4_general_ci`
      );
      const resRoleList = dbRoleList.map(
        ({ discord, display, role, role_id }) => {
          const resRoleItem: IResRoleRowItem = {
            discord: Boolean(discord),
            display: Boolean(display),
            id: role_id,
            name: role,
          };

          return resRoleItem;
        }
      );

      return res.status(200).json(resRoleList);
    }

    // post
    // ------------------------------------------------------------
    case "POST": {
      // create role
      const { name } = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(name)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name is required." });
      }
      const roleIdNew = await generateId(
        `SELECT role_id
        FROM op_roles
        WHERE role_id=?`
      );

      await pool.query(
        `INSERT INTO op_roles (
          changed_by, create_role,
          delete_role,
          display,
          role,
          role_id
        )
        VALUES (${actor()}, true, false, true, ?, ?)`,
        [name, roleIdNew]
      );

      return res.status(201).json({
        statusCode: 201,
        message: "Created",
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
