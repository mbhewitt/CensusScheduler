import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqRoleDisplayItem } from "@/components/types/roles";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { PROTECTED_ROLE_IDS } from "@/constants";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const roles = async (req: NextApiRequest, res: NextApiResponse) => {
  const { roleId } = req.query;
  if (req.method !== "GET" && PROTECTED_ROLE_IDS.includes(Number(roleId))) {
    return res
      .status(403)
      .json({ statusCode: 403, message: "Built-in roles can't be changed" });
  }

  switch (req.method) {
    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update role display
      const { checked }: IReqRoleDisplayItem = JSON.parse(req.body);
      if (typeof checked !== "boolean") {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Bad request body" });
      }

      await pool.query<RowDataPacket[]>(
        `UPDATE op_roles
        SET changed_by = ${actor()}, display=?
        WHERE role_id=?`,
        [checked, roleId]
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
