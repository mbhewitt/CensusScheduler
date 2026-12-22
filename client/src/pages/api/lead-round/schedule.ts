import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isAdmin, isFormEditor } from "@/lib/authz";
import { roundSchedule } from "@/lib/leadRound";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #760: the scheduler's view. GET (FormEditor or admin, Mew 11/30 Q6) =
// slots, invitees' answers, history, signups, drafts. POST / DELETE
// {shiftboardId, timePositionId} (admin) adds or drops a draft assignment;
// nothing is blocked here (Q5), Publish adds them for real.
const scheduleHandler = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const me = session.shiftboardId;
  const admin = await isAdmin(me);
  if (req.method === "GET") {
    if (!admin && !(await isFormEditor(me)))
      return res
        .status(403)
        .json({ statusCode: 403, message: "FormEditor or admin required" });
    return res.status(200).json({ ...(await roundSchedule()), admin });
  }
  if (!admin)
    return res.status(403).json({ statusCode: 403, message: "Admin required" });
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const ids = [Number(body?.shiftboardId), Number(body?.timePositionId)];
  if (!ids.every((n) => Number.isInteger(n) && n > 0))
    return res.status(400).json({ statusCode: 400, message: "Bad ids" });
  if (req.method === "POST") {
    await pool.query(
      `INSERT IGNORE INTO op_lead_assignments
         (shiftboard_id, time_position_id, changed_by)
       VALUES (?, ?, ${actor()})`,
      ids
    );
    return res.status(201).json({ ok: true });
  }
  if (req.method === "DELETE") {
    await pool.query(
      "DELETE FROM op_lead_assignments WHERE shiftboard_id = ? AND time_position_id = ?",
      ids
    );
    return res.status(200).json({ ok: true });
  }
  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
};

export default withAuth(scheduleHandler);
