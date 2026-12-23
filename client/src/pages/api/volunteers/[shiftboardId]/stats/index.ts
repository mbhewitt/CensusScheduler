import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isOwnerOrAdmin } from "@/lib/authz";
import { PAST_SHIFTS_SQL } from "@/lib/shiftHistory";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/volunteers/{id}/stats — lifetime Census numbers for the account
// sidebar (#839, Mew roadmap item 1). Owner or admin.
//   past       = every past signup, whatever came of it (#111)
//   completed  = checked in and not canceled (Mew 11/27: a canceled shift
//                never counts toward shift counts)
//   years      = burn years with a completed shift, on or off playa
//                (placeholder rows count: they mark someone active then)
//   shifts     = completed with CSP > 0 ("shifts completed")
//   per type   = completed, CSP > 0, by department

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
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT
       COUNT(*) AS past,
       MIN(IF(done, burn_year, NULL)) AS firstYear,
       COUNT(DISTINCT IF(done, burn_year, NULL)) AS years,
       COALESCE(SUM(done AND csp > 0), 0) AS shifts,
       COALESCE(SUM(done AND csp > 0 AND department = 'Sampling'), 0) AS sampling,
       COALESCE(SUM(done AND csp > 0 AND department = 'OutReach'), 0) AS outreach,
       COALESCE(SUM(done AND csp > 0 AND department = 'DataEntry'), 0) AS dataEntry,
       COALESCE(SUM(done AND csp > 0 AND department IN ('SetupStrike', 'ConDecon')), 0) AS setupStrike
     FROM (
       SELECT x.*, (x.checked_in AND NOT x.canceled) AS done
       FROM (${PAST_SHIFTS_SQL}) x
     ) y`,
    [shiftboardId, shiftboardId]
  );
  return res.status(200).json({
    dataEntry: Number(row.dataEntry),
    firstYear: row.firstYear == null ? null : Number(row.firstYear),
    outreach: Number(row.outreach),
    past: Number(row.past),
    sampling: Number(row.sampling),
    setupStrike: Number(row.setupStrike),
    shifts: Number(row.shifts),
    years: Number(row.years),
  });
};

export default withAuth(stats);
