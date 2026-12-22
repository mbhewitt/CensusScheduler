import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isAdmin } from "@/lib/authz";
import { hiddenFilterSql } from "@/lib/exclusions";
import { readSessionFromRequest } from "@/lib/session";
import { EMBARGOED_UNTIL_SQL, PUBLISH_CLOSED_SQL } from "@/lib/shiftRelease";
import { getShiftList } from "@/utils/getShiftList";
import { pool } from "lib/database";

const shifts = async (req: NextApiRequest, res: NextApiResponse) => {
  const { filter } = req.query;

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      let dbShiftList = [];
      // #869: embargoed shifts (release date not reached) are admin-only
      const session = await readSessionFromRequest(req);
      const embargoFilter =
        session && (await isAdmin(session.shiftboardId))
          ? ""
          : `AND ${EMBARGOED_UNTIL_SQL} IS NULL AND NOT ${PUBLISH_CLOSED_SQL}`;
      const hiddenFilter = hiddenFilterSql(session?.shiftboardId);

      // get all training shifts
      if (filter === "trainings") {
        [dbShiftList] = await pool.query<RowDataPacket[]>(
          `SELECT
            d.date,
            d.datename,
            sc.department,
            sc.shift_category_id,
            sn.shift_name,
            COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position,
            ${EMBARGOED_UNTIL_SQL} AS embargoed_until,
            st.end_time,
            st.end_time_text,
            st.shift_times_id,
            st.start_time,
            st.start_time_text,
            stp.sap_points,
            stp.slots,
            stp.time_position_id,
            vs.remove_shift,
            vs.shiftboard_id
          FROM op_shift_times AS st
          JOIN op_shift_name AS sn
          ON sn.delete_shift=false
          AND sn.off_playa=false
          AND sn.shift_name_id=st.shift_name_id
          LEFT JOIN op_shift_category AS sc
          ON sc.delete_category=false
          AND sc.shift_category_id=sn.shift_category_id
          LEFT JOIN op_dates AS d
          ON d.date_id=st.start_date_id
          JOIN op_shift_time_position AS stp
          ON stp.remove_time_position=false
          AND stp.shift_times_id=st.shift_times_id
          LEFT JOIN op_position_type AS pt
          ON pt.position_type_id=stp.position_type_id
          LEFT JOIN op_volunteer_shifts AS vs
          ON vs.remove_shift=false
          AND vs.time_position_id=stp.time_position_id
          WHERE st.remove_shift_time=false
          AND st.canceled=false
          AND sc.department="Training"
          ${embargoFilter}
          ${hiddenFilter}
          ORDER BY d.date, st.start_time_text`
        );
      } else {
        // filter=all (C-914) also returns off-playa shift types (meetings),
        // flagged isOffPlaya; the plain call stays playa-only
        const offPlayaFilter = filter === "all" ? "" : "AND sn.off_playa=false";
        // get all shifts (including canceled — UI strikes them through
        // and prevents adds; volunteers still need to see them so they
        // know they were canceled and can self-remove)
        [dbShiftList] = await pool.query<RowDataPacket[]>(
          `SELECT
            d.date,
            d.datename,
            sc.department,
            sc.shift_category_id,
            sn.off_playa,
            sn.shift_name,
            COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position,
            ${EMBARGOED_UNTIL_SQL} AS embargoed_until,
            st.canceled,
            st.end_time,
            st.end_time_text,
            st.shift_times_id,
            st.start_time,
            st.start_time_text,
            stp.sap_points,
            stp.slots,
            stp.time_position_id,
            vs.shiftboard_id
          FROM op_shift_times AS st
          JOIN op_shift_name AS sn
          ON sn.delete_shift=false
          ${offPlayaFilter}
          AND sn.shift_name_id=st.shift_name_id
          LEFT JOIN op_shift_category AS sc
          ON sc.delete_category=false
          AND sc.shift_category_id=sn.shift_category_id
          LEFT JOIN op_dates AS d
          ON d.date_id=st.start_date_id
          JOIN op_shift_time_position AS stp
          ON stp.remove_time_position=false
          AND stp.shift_times_id=st.shift_times_id
          LEFT JOIN op_position_type AS pt
          ON pt.position_type_id=stp.position_type_id
          LEFT JOIN op_volunteer_shifts AS vs
          ON vs.remove_shift=false
          AND vs.time_position_id=stp.time_position_id
          WHERE st.remove_shift_time=false
          ${embargoFilter}
          ${hiddenFilter}
          ORDER BY d.date, st.start_time_text`
        );
      }
      const resShiftList = getShiftList(dbShiftList);

      return res.status(200).json(resShiftList);
    }

    // default
    // ------------------------------------------------------------
    // send error message
    default: {
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default shifts;
