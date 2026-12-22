import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isRoundSlot, myRoundShifts, PREFS, type Pref } from "@/lib/leadRound";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #760: an invitee's lead/driver slots. GET lists them with my answer; PUT
// {timePositionId, pref} saves one (pref null clears it).
const leadRoundHandler = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const me = session.shiftboardId;
  if (req.method === "GET")
    return res.status(200).json({ shifts: await myRoundShifts(me) });
  if (req.method !== "PUT")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });

  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const timePositionId = Number(body?.timePositionId);
  const pref = body?.pref ?? null;
  if (pref !== null && !PREFS.includes(pref as Pref))
    return res.status(400).json({ statusCode: 400, message: "Bad answer" });
  if (!(await isRoundSlot(me, timePositionId)))
    return res
      .status(403)
      .json({ statusCode: 403, message: "That shift isn't on your list" });
  await pool.query(
    pref === null
      ? "DELETE FROM op_lead_prefs WHERE shiftboard_id = ? AND time_position_id = ?"
      : `INSERT INTO op_lead_prefs (shiftboard_id, time_position_id, pref, changed_by)
         VALUES (?, ?, ?, ${actor()})
         ON DUPLICATE KEY UPDATE pref = VALUES(pref), changed_by = VALUES(changed_by)`,
    pref === null ? [me, timePositionId] : [me, timePositionId, pref]
  );
  return res.status(200).json({ pref });
};

export default withAuth(leadRoundHandler);
