import { RowDataPacket } from "mysql2";

import type { IReqRoleItem, IResRoleRowItem } from "@/components/types/roles";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { generateId } from "@/utils/generateId";
import { isSuperAdmin } from "@/lib/authz";
import { isName, isOptionalText } from "@/lib/setupRules";
import type { ApiHandlerWithSession } from "@/lib/withAuth";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const roles: ApiHandlerWithSession = async (req, res, session) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all roles; notes are for admins only (#472)
      const showNotes = await isSuperAdmin(session.shiftboardId);
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          discord,
          display,
          display_name,
          notes,
          role,
          role_id
        FROM op_roles
        WHERE delete_role=false
        ORDER BY role COLLATE utf8mb4_general_ci`
      );
      const resRoleList = dbRoleList.map(
        ({ discord, display, display_name, notes, role, role_id }) => {
          const resRoleItem: IResRoleRowItem = {
            discord: Boolean(discord),
            display: Boolean(display),
            displayName: display_name ?? "",
            id: role_id,
            name: role,
            ...(showNotes && { notes: notes ?? "" }),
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
      const { displayName, name, notes }: IReqRoleItem = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(name)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name is required." });
      }
      if (!isOptionalText(displayName, 128) || !isOptionalText(notes, 2000)) {
        return res.status(400).json({
          statusCode: 400,
          message: "Display name (128) or notes (2000) is too long.",
        });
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
          display_name,
          notes,
          role,
          role_id
        )
        VALUES (${actor()}, true, false, true, ?, ?, ?, ?)`,
        [displayName?.trim() || null, notes?.trim() || null, name, roleIdNew]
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
