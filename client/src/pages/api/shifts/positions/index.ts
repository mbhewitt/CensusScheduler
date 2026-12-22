import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type {
  IReqShiftPositionItem,
  IResShiftPositionRowItem,
} from "@/components/types/shifts/positions";
import { actor } from "@/lib/actor";
import { toDescriptionHtml } from "@/lib/content";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { generateId } from "@/utils/generateId";
import { isName, isOptionalInt, isOptionalText } from "@/lib/setupRules";
import { pool } from "lib/database";

const shiftPositions = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all positions
      const [dbShiftPositionList] = await pool.query<RowDataPacket[]>(
        `SELECT
          position_type_id,
          position
        FROM op_position_type AS pt
        WHERE delete_position=false
        ORDER BY position COLLATE utf8mb4_general_ci`
      );
      const resShiftPositionList = dbShiftPositionList.map(
        ({ position_type_id, position }) => {
          const resShiftPositionItem: IResShiftPositionRowItem = {
            id: position_type_id,
            name: position,
          };

          return resShiftPositionItem;
        }
      );

      return res.status(200).json(resShiftPositionList);
    }

    // post
    // ------------------------------------------------------------
    case "POST": {
      // create shift position
      const {
        critical,
        details,
        endTimeOffset,
        lead,
        name: positionName,
        prerequisite: { id: prerequisiteId },
        role: { id: roleId },
        hiddenRole: { id: hiddenRoleId } = { id: 0 },
        startTimeOffset,
      }: IReqShiftPositionItem = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(positionName)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name is required." });
      }
      if (
        !isOptionalText(details) ||
        ![critical, lead].every((v) => v == null || typeof v === "boolean") ||
        ![
          endTimeOffset,
          startTimeOffset,
          prerequisiteId,
          roleId,
          hiddenRoleId,
        ].every(isOptionalInt)
      ) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Bad request body" });
      }
      const positionIdNew = await generateId(
        `SELECT position_type_id
        FROM op_position_type
        WHERE position_type_id=?`
      );

      await pool.query(
        // must use backticks for "lead" keyword
        `INSERT INTO op_position_type (changed_by, create_position, critical, end_time_offset, \`lead\`, position_details, position_type_id, position, prerequisite_id, role_id, hidden_role_id, start_time_offset) VALUES (${actor()}, true, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          critical,
          endTimeOffset,
          lead,
          toDescriptionHtml(details),
          positionIdNew,
          positionName,
          prerequisiteId,
          roleId,
          hiddenRoleId || null,
          startTimeOffset,
        ]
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

// Super admin only, like the setup pages' AuthGate (#535, #687).
export default withWriteGuard(shiftPositions, "superadmin", {
  draft: true,
  permission: "shift_setup:update",
});
