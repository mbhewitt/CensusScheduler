import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { IDS_OF_SQL } from "@/lib/aliases";
import { isOwnerOrAdmin } from "@/lib/authz";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/volunteers/{id}/stats — lifetime Census numbers for the account
// sidebar (#839, Mew roadmap item 1). Owner or admin.
//   completed  = checked in and not canceled (Mew 11/27: a canceled shift
//                never counts toward shift counts)
//   years      = burn years with a completed shift, on or off playa
//                (placeholder rows count: they mark someone active then)
//   shifts     = completed with CSP > 0 ("shifts completed")
//   per type   = completed, CSP > 0, by department
// Reads the permanent record (op_shift_history) plus this season's past
// shifts from the live tables for burn years not loaded yet.
const BURN_END = (d: string) =>
  `(DATE(CONCAT(YEAR(${d}), '-09-01')) + INTERVAL ((7 - WEEKDAY(DATE(CONCAT(YEAR(${d}), '-09-01')))) % 7 + 7) DAY)`;
const BURN_YEAR = (d: string) => `(YEAR(${d}) + (${d} > ${BURN_END(d)}))`;

const stats = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const shiftboardId = Number(req.query.shiftboardId);
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  if (!(await isOwnerOrAdmin(session, shiftboardId))) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }
  const day = "COALESCE(d.date, DATE(st.start_time))";
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT
       MIN(burn_year) AS firstYear,
       COUNT(DISTINCT burn_year) AS years,
       COALESCE(SUM(csp > 0), 0) AS shifts,
       COALESCE(SUM(csp > 0 AND department = 'Sampling'), 0) AS sampling,
       COALESCE(SUM(csp > 0 AND department = 'OutReach'), 0) AS outreach,
       COALESCE(SUM(csp > 0 AND department = 'DataEntry'), 0) AS dataEntry,
       COALESCE(SUM(csp > 0 AND department IN ('SetupStrike', 'ConDecon')), 0) AS setupStrike
     FROM (
       SELECT h.burn_year, h.department, h.csp
       FROM op_shift_history h
       WHERE h.shiftboard_id IN ${IDS_OF_SQL} AND h.checked_in AND NOT h.canceled
       UNION ALL
       SELECT ${BURN_YEAR(day)}, sc.department, COALESCE(stp.sap_points, 0)
       FROM op_volunteer_shifts vs
       JOIN op_shift_time_position stp ON stp.time_position_id = vs.time_position_id
       JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
       JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
       LEFT JOIN op_shift_category sc ON sc.shift_category_id = sn.shift_category_id
       LEFT JOIN op_dates d ON d.date_id = st.start_date_id
       WHERE vs.shiftboard_id = ? AND vs.remove_shift = false
         AND vs.checked_in AND NOT st.canceled
         AND ${day} < DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'))
         AND ${BURN_YEAR(day)} > (SELECT COALESCE(MAX(burn_year), 0) FROM op_shift_history)
     ) x`,
    [shiftboardId, shiftboardId, shiftboardId]
  );
  return res.status(200).json({
    dataEntry: Number(row.dataEntry),
    firstYear: row.firstYear == null ? null : Number(row.firstYear),
    outreach: Number(row.outreach),
    sampling: Number(row.sampling),
    setupStrike: Number(row.setupStrike),
    shifts: Number(row.shifts),
    years: Number(row.years),
  });
};

export default withAuth(stats);
