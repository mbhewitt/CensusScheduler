import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type {
  IReqShiftTypeItem,
  IReqShiftTypeTimeItem,
  IResShiftTypeRowItem,
} from "@/components/types/shifts/types";
import { actor } from "@/lib/actor";
import { toDescriptionHtml } from "@/lib/content";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { generateId } from "@/utils/generateId";
import { shiftTypeProblem } from "@/lib/setupRules";
import { deletedPositionAdded } from "@/lib/shiftTimes";
import { pool } from "lib/database";

interface IHandleTimeListAdd {
  timeList: IReqShiftTypeTimeItem[];
  typeId: number;
}

export const handleTimeListAdd = async ({
  timeList,
  typeId,
}: IHandleTimeListAdd): Promise<number[]> => {
  const timeIdList: number[] = [];
  // insert new shift time rows. NOTE: sequential for-of (not forEach) so every
  // INSERT is actually awaited before the caller's handler responds — a bare
  // forEach(async ...) fires-and-forgets, so the "add shift/position" write
  // could still be in flight when the API returns 200 and the client refetches,
  // making the new row appear missing until a later reload (#515). Sequential
  // also avoids generateId() races on concurrent inserts.
  for (const {
    endTime,
    instance,
    meal,
    notes,
    positionList,
    startTime,
  } of timeList) {
    const timeIdNew = await generateId(
      `SELECT shift_times_id
        FROM op_shift_times
        WHERE shift_times_id=?`
    );

    // start_date_id / end_date_id are FK lookups into op_dates by the
    // calendar date portion of start_time / end_time. Every downstream
    // query (/api/shifts, /api/shifts/types/[typeId], /api/shifts/[timeId]/
    // volunteers, etc.) JOINs op_dates via these FKs to get the date label,
    // so a row without them shows up as an orphan with NULL date/datename.
    // Missing date matches resolve to NULL — same as the old behavior.
    //
    // start_time_text / end_time_text hold the bare "HH:mm" — the Shift
    // Types form GET reads ONLY these (not start_time/end_time), so a row
    // without them renders as blank/red time fields in the form (#395).
    await pool.query(
      `INSERT INTO op_shift_times (
          changed_by, add_shift_time,
          end_date_id,
          end_time,
          end_time_text,
          meal,
          notes,
          shift_instance,
          shift_name_id,
          shift_times_id,
          start_date_id,
          start_time,
          start_time_text
        )
        VALUES (${actor()}, 
          true,
          (SELECT date_id FROM op_dates WHERE date = DATE(?) AND delete_date = false LIMIT 1),
          ?, DATE_FORMAT(?, '%H:%i'), ?, ?, ?, ?, ?,
          (SELECT date_id FROM op_dates WHERE date = DATE(?) AND delete_date = false LIMIT 1),
          ?, DATE_FORMAT(?, '%H:%i')
        )`,
      [
        endTime,
        endTime,
        endTime,
        meal,
        notes,
        instance,
        typeId,
        timeIdNew,
        startTime,
        startTime,
        startTime,
      ]
    );

    timeIdList.push(timeIdNew);

    for (const { alias, positionId, sapPoints, slots } of positionList) {
      const timePositionIdNew = await generateId(
        `SELECT time_position_id
          FROM op_shift_time_position
          WHERE time_position_id=?`
      );

      await pool.query(
        `INSERT INTO op_shift_time_position (
            changed_by, add_time_position,
            position_alias,
            position_type_id,
            sap_points,
            shift_times_id,
            slots,
            time_position_id
          )
          VALUES (${actor()}, true, ?, ?, ?, ?, ?, ?)`,
        [alias, positionId, sapPoints, timeIdNew, slots, timePositionIdNew]
      );
    }
  }
  return timeIdList;
};

const shiftTypes = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all types
      const [dbTypeList] = await pool.query<RowDataPacket[]>(
        `SELECT
          sc.shift_category,
          sn.shift_name,
          sn.shift_name_id
        FROM op_shift_name as sn
        LEFT JOIN op_shift_category as sc
        ON sc.shift_category_id=sn.shift_category_id
        WHERE delete_shift=false
        ORDER BY shift_name COLLATE utf8mb4_general_ci`
      );
      const resTypeList = dbTypeList.map(
        ({ shift_category, shift_name, shift_name_id }) => {
          const resTypeItem: IResShiftTypeRowItem = {
            category: { name: shift_category ?? "" },
            id: shift_name_id,
            name: shift_name,
          };

          return resTypeItem;
        }
      );

      return res.status(200).json(resTypeList);
    }

    // post
    // ------------------------------------------------------------
    case "POST": {
      // #852: the shift type form's required fields and limits
      const problem = shiftTypeProblem(JSON.parse(req.body));
      if (problem) {
        return res.status(400).json({ statusCode: 400, message: problem });
      }
      // create shift type
      const {
        information: {
          category: { id },
          details,
          hiddenRole,
          isCheckInDefault,
          isCore,
          isOffPlaya,
          name,
        },
        timeList,
      }: IReqShiftTypeItem = JSON.parse(req.body);
      const deleted = await deletedPositionAdded(0, timeList);
      if (deleted) {
        return res.status(409).json({
          statusCode: 409,
          message: `The position ${deleted} has been deleted. Remove it from the times first.`,
        });
      }
      const typeIdNew = await generateId(
        `SELECT shift_name_id
        FROM op_shift_name
        WHERE shift_name_id=?`
      );

      // insert new shift name row
      await pool.query(
        `INSERT INTO op_shift_name (
          changed_by, core,
          create_shift,
          default_checked_in,
          hidden_role_id,
          off_playa,
          shift_category_id,
          shift_details,
          shift_name,
          shift_name_id
        )
        VALUES (${actor()}, ?, true, ?, ?, ?, ?, ?, ?, ?)`,
        [
          isCore,
          isCheckInDefault,
          hiddenRole?.id || null,
          isOffPlaya,
          id,
          toDescriptionHtml(details),
          name,
          typeIdNew,
        ]
      );

      // insert new shift time rows
      handleTimeListAdd({ timeList, typeId: typeIdNew });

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
export default withWriteGuard(shiftTypes, "superadmin", {
  draft: true,
  permission: "shift_setup:update",
});
