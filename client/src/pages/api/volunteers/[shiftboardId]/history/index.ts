import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResPastShiftList } from "@/components/types/volunteers/history";
import { isOwnerOrAdmin } from "@/lib/authz";
import { PAST_SHIFTS_SQL } from "@/lib/shiftHistory";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/volunteers/{id}/history — every past shift of one volunteer (#111),
// newest first. Owner or admin. No contact details, review scores or notes.
const history = async (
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
  const [[volunteer]] = await pool.query<RowDataPacket[]>(
    `SELECT playa_name, world_name FROM op_volunteers WHERE shiftboard_id = ?`,
    [shiftboardId]
  );
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT * FROM (${PAST_SHIFTS_SQL}) x ORDER BY date DESC, start_time DESC`,
    [shiftboardId, shiftboardId]
  );
  const body: IResPastShiftList = {
    name: volunteer?.playa_name || volunteer?.world_name || "",
    shiftList: rows.map((r) => ({
      burnYear: Number(r.burn_year),
      canceled: Boolean(r.canceled),
      checkedIn: Boolean(r.checked_in),
      csp: Number(r.csp),
      date: r.date,
      department: r.department ?? "",
      endTime: r.end_time ?? "",
      hours: Number(Number(r.hours).toFixed(2)),
      position: r.position ?? "",
      shiftName: r.shift_name ?? "",
      startTime: r.start_time,
    })),
  };
  return res.status(200).json(body);
};

export default withAuth(history);
