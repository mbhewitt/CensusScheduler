import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResVolunteerShiftCountItem } from "@/components/types/volunteers";
import { pool } from "lib/database";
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
          vs.noshow,
          stp.sap_points
        FROM op_volunteers AS v
        LEFT JOIN op_volunteer_shifts AS vs
        ON vs.shiftboard_id=v.shiftboard_id
        -- exclude removed shifts so dropped signups don't inflate the
        -- Attended/Absent/Remaining counts (kept in the ON clause to
        -- preserve the LEFT JOIN for volunteers with no shifts).
        AND vs.remove_shift=false
        -- CSP: same rule as the volunteer info page (every kept signup)
        LEFT JOIN op_shift_time_position AS stp
        ON stp.time_position_id=vs.time_position_id
        AND stp.remove_time_position=false
        WHERE v.delete_volunteer=false
        ORDER BY
          v.playa_name COLLATE utf8mb4_general_ci,
          v.world_name COLLATE utf8mb4_general_ci`
      );
      const resVolunteerList: IResVolunteerShiftCountItem[] = [];

      dbVolunteerList.forEach(
        ({
          noshow,
          notes,
          playa_name,
          sap_points,
          shiftboard_id,
          world_name,
        }) => {
          const resVolunteerLast = resVolunteerList.at(-1);

          // if volunteer in last row is same as this row
          // then add shift count
          if (
            resVolunteerLast &&
            resVolunteerLast.shiftboardId === shiftboard_id
          ) {
            resVolunteerLast.csp += Number(sap_points ?? 0);
            switch (noshow) {
              case "":
                resVolunteerLast.attendedCount += 1;
                break;
              case "Yes":
                resVolunteerLast.noShowCount += 1;
                break;
              case "X":
                resVolunteerLast.remainingCount += 1;
                break;
              default:
            }
            // else add new shift count item
          } else {
            const resVolunteerNew = {
              attendedCount: 0,
              csp: Number(sap_points ?? 0),
              isNotes: Boolean(notes),
              noShowCount: 0,
              playaName: playa_name,
              remainingCount: 0,
              shiftboardId: shiftboard_id,
              worldName: world_name,
            };

            switch (noshow) {
              case "":
                resVolunteerNew.attendedCount += 1;
                break;
              case "Yes":
                resVolunteerNew.noShowCount += 1;
                break;
              case "X":
                resVolunteerNew.remainingCount += 1;
                break;
              default:
            }

            resVolunteerList.push(resVolunteerNew);
          }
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
