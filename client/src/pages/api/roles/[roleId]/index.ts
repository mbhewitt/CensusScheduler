import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqRoleItem, IResRoleRowItem } from "@/components/types/roles";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { PROTECTED_ROLE_IDS } from "@/constants";
import { isName, isOptionalText } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const roles = async (req: NextApiRequest, res: NextApiResponse) => {
  const { roleId } = req.query;
  // #852: a built-in role is never renamed or deleted; its display name and
  // notes can still be written down (#472, #500)
  const isProtected = PROTECTED_ROLE_IDS.includes(Number(roleId));
  const refuseBuiltIn = () =>
    res
      .status(403)
      .json({ statusCode: 403, message: "Built-in roles can't be changed" });
  if (req.method === "DELETE" && isProtected) return refuseBuiltIn();

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get role
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          discord,
          display,
          display_name,
          role,
          role_id
        FROM op_roles
        WHERE role_id=?`,
        [roleId]
      );
      const [resRoleFirst] = dbRoleList.map(
        ({ discord, display, display_name, role, role_id }: RowDataPacket) => {
          const resRoleItem: IResRoleRowItem = {
            discord: Boolean(discord),
            display: Boolean(display),
            displayName: display_name ?? "",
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
      if (isProtected) {
        const [dbCurrent] = await pool.query<RowDataPacket[]>(
          `SELECT role FROM op_roles WHERE role_id=?`,
          [roleId]
        );
        if (dbCurrent[0]?.role !== name) return refuseBuiltIn();
      }

      // a field that is not sent is left as it is
      const sets = ["role=?"];
      const values: (null | string)[] = [name];
      if (displayName !== undefined) {
        sets.push("display_name=?");
        values.push(displayName.trim() || null);
      }
      if (notes !== undefined) {
        sets.push("notes=?");
        values.push(notes.trim() || null);
      }
      await pool.query<RowDataPacket[]>(
        `UPDATE op_roles
        SET
          changed_by = ${actor()}, ${sets.join(", ")},
          update_role=true
        WHERE role_id=?`,
        [...values, roleId]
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
