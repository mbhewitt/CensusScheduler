import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { notifyCancelFlip } from "@/components/api/assignmentNotify";
import { actor } from "@/lib/actor";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// PATCH /api/shifts/{timeId}/cancel { canceled } — cancel or restore one shift
// time right away, no draft (#940 R7: on playa its leads, VCs and Managers;
// off playa ShiftEditors and Admins, per the shift:cancel grants). Emails the
// volunteers on it, like the shift setup form does.
const cancel = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "PATCH") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const timeId = Number(req.query.timeId);
  const body =
    typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
  const canceled = body?.canceled;
  if (!Number.isInteger(timeId) || typeof canceled !== "boolean") {
    return res.status(400).json({ statusCode: 400, message: "Bad fields." });
  }
  if (
    !(await can(session, "shift:cancel", {
      onPlaya: isOnPlayaRequest(req.cookies),
      shiftTimesId: timeId,
    }))
  ) {
    return res
      .status(403)
      .json({ statusCode: 403, message: "You can't cancel this shift." });
  }
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT canceled FROM op_shift_times
     WHERE shift_times_id = ? AND NOT remove_shift_time`,
    [timeId]
  );
  if (!row) {
    return res.status(404).json({ statusCode: 404, message: "Unknown shift." });
  }
  if (Boolean(row.canceled) !== canceled) {
    await pool.query(
      `UPDATE op_shift_times SET changed_by = ${actor()}, canceled = ?,
         update_shift_time = true
       WHERE shift_times_id = ?`,
      [canceled, timeId]
    );
    await notifyCancelFlip(pool, timeId, canceled);
  }
  return res.status(200).json({ statusCode: 200, message: "OK" });
};

export default withAuth(cancel);
