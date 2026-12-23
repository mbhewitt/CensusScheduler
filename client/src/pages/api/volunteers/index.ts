import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResVolunteerShiftCountItem } from "@/components/types/volunteers";
import { pool } from "lib/database";
import { countsAsShift } from "@/lib/shiftCounts";
import { withAuth } from "@/lib/withAuth";
import { isAdmin } from "@/lib/authz";

const volunteers = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  // Admin-only: the full volunteer roster is admin data. This endpoint had
  // NO auth at all — any caller (even unauthenticated) could dump every
  // volunteer's name/id. Now requires a logged-in admin.
  if (!(await isAdmin(session.shiftboardId))) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all volunteers and their shift counts
      const [dbVolunteerList] = await pool.query<RowDataPacket[]>(
        `SELECT
          v.notes,
          v.playa_name,
          v.shiftboard_id,
          v.world_name,
          -- #840: not checked in counts as Absent once the shift has ended,
          -- Remaining before that. NULL = nothing to count: no shifts, or
          -- this one is canceled or deleted (lib/shiftCounts).
          CASE WHEN ${countsAsShift("st")} AND NOT st.remove_shift_time THEN
            CASE
              WHEN vs.checked_in=1 THEN 'attended'
              WHEN st.end_time < CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')
                THEN 'absent'
              ELSE 'remaining'
            END
          END AS attendance,
          stp.sap_points
        FROM op_volunteers AS v
        LEFT JOIN op_volunteer_shifts AS vs
        ON vs.shiftboard_id=v.shiftboard_id
        -- exclude removed shifts so dropped signups don't inflate the
        -- Attended/Absent/Remaining counts (kept in the ON clause to
        -- preserve the LEFT JOIN for volunteers with no shifts).
        AND vs.remove_shift=false
        -- CSP: same rule as the volunteer info page (every kept signup,
        -- canceled shifts included)
        LEFT JOIN op_shift_time_position AS stp
        ON stp.time_position_id=vs.time_position_id
        AND stp.remove_time_position=false
        LEFT JOIN op_shift_times AS st
        ON st.shift_times_id=stp.shift_times_id
        WHERE v.delete_volunteer=false
        ORDER BY
          v.playa_name COLLATE utf8mb4_general_ci,
          v.world_name COLLATE utf8mb4_general_ci`
      );
      const resVolunteerList: IResVolunteerShiftCountItem[] = [];

      dbVolunteerList.forEach(
        ({
          attendance,
          notes,
          playa_name,
          sap_points,
          shiftboard_id,
          world_name,
        }) => {
          let item = resVolunteerList.at(-1);

          // rows are one per signup; start a new item per volunteer
          if (!item || item.shiftboardId !== shiftboard_id) {
            item = {
              absentCount: 0,
              attendedCount: 0,
              csp: 0,
              isNotes: Boolean(notes),
              playaName: playa_name,
              remainingCount: 0,
              shiftboardId: shiftboard_id,
              worldName: world_name,
            };
            resVolunteerList.push(item);
          }
          item.csp += Number(sap_points ?? 0);
          if (attendance === "attended") item.attendedCount += 1;
          if (attendance === "absent") item.absentCount += 1;
          if (attendance === "remaining") item.remainingCount += 1;
        }
      );

      return res.status(200).json(resVolunteerList);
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

export default withAuth(volunteers);
