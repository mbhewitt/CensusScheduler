import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type {
  IReqShiftPositionItem,
  IResShiftPositionItem,
} from "@/components/types/shifts/positions";
import { actor } from "@/lib/actor";
import { toDescriptionHtml } from "@/lib/content";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { isTrainingList, savePositionTrainings } from "@/lib/positionTrainings";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";

const shiftPositions = async (req: NextApiRequest, res: NextApiResponse) => {
  const { positionId } = req.query;

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get position
      const [dbShiftPositionList] = await pool.query<RowDataPacket[]>(
        `SELECT
          pt.critical,
          pt.end_time_offset,
          pt.lead,
          pt.position_details,
          pt.position_type_id,
          pt.position,
          pt.start_time_offset,
          r.role,
          hr.role AS hidden_role,
          sc.shift_category
        FROM op_position_type AS pt
        LEFT JOIN op_roles AS r
        ON r.role_id=pt.role_id
        LEFT JOIN op_roles AS hr
        ON hr.role_id=pt.hidden_role_id
        LEFT JOIN op_shift_category AS sc
        ON sc.shift_category_id=pt.prerequisite_id
        WHERE pt.position_type_id=?`,
        [positionId]
      );
      const [dbTrainingList] = await pool.query<RowDataPacket[]>(
        `SELECT pt.training_id
        FROM op_position_trainings AS pt
        JOIN op_trainings AS t ON t.training_id=pt.training_id AND t.delete_training=false
        WHERE pt.position_type_id=? AND pt.delete_position_training=false`,
        [positionId]
      );
      const [resShiftPositionFirst] = dbShiftPositionList.map(
        ({
          critical,
          end_time_offset,
          lead,
          position_details,
          position,
          start_time_offset,
          role,
          hidden_role,
          shift_category,
        }: RowDataPacket) => {
          const resShiftPositionItem: IResShiftPositionItem = {
            critical: Boolean(critical),
            endTimeOffset: end_time_offset,
            lead: Boolean(lead),
            details: position_details,
            name: position,
            prerequisite: {
              name: shift_category ?? "",
            },
            startTimeOffset: start_time_offset,
            role: {
              name: role ?? "",
            },
            hiddenRole: {
              name: hidden_role ?? "",
            },
            trainingIds: dbTrainingList.map((t) => t.training_id),
          };

          return resShiftPositionItem;
        }
      );

      return res.status(200).json(resShiftPositionFirst);
    }

    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update shift position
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
        trainingIds,
      }: IReqShiftPositionItem = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(positionName)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name is required." });
      }
      if (!(await isTrainingList(trainingIds))) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Unknown training." });
      }

      await pool.query<RowDataPacket[]>(
        // must use backticks for "lead" keyword
        `UPDATE op_position_type SET changed_by=${actor()}, critical=?, end_time_offset=?, \`lead\`=?, position_details=?, position=?, prerequisite_id=?, role_id=?, hidden_role_id=?, start_time_offset=?, update_position=true WHERE position_type_id=?`,
        [
          critical,
          endTimeOffset,
          lead,
          toDescriptionHtml(details),
          positionName,
          prerequisiteId,
          roleId,
          hiddenRoleId || null,
          startTimeOffset,
          positionId,
        ]
      );
      await savePositionTrainings(String(positionId), trainingIds);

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
        `SELECT 1 FROM op_shift_time_position AS stp JOIN op_shift_times AS st ON st.shift_times_id=stp.shift_times_id AND st.remove_shift_time=false JOIN op_shift_name AS sn ON sn.shift_name_id=st.shift_name_id AND sn.delete_shift=false WHERE stp.position_type_id=? AND stp.remove_time_position=false LIMIT 1`,
        [positionId]
      );
      if (dbInUse.length > 0) {
        return res.status(409).json({
          statusCode: 409,
          message:
            "This position is still used by shift types. Remove it from them first.",
        });
      }
      // delete shift position
      await pool.query<RowDataPacket[]>(
        `UPDATE op_position_type
        SET changed_by = ${actor()}, delete_position=true
        WHERE position_type_id=?`,
        [positionId]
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

// Super admin only, like the setup pages' AuthGate (#535, #687).
export default withWriteGuard(shiftPositions, "superadmin", {
  draft: true,
  permission: "shift_setup:update",
});
