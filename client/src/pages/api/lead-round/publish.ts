import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { autoSetArrival } from "@/components/api/arrivalAutoSet";
import { notifyRoundAssignments } from "@/components/api/assignmentNotify";
import { checkShiftAdd, insertSignup } from "@/components/api/shiftAddRules";
import { isAdmin } from "@/lib/authz";
import { sendFormInvites } from "@/lib/formInvites";
import { enrollTrainee } from "@/lib/traineeEnroll";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #760: Publish turns every draft assignment into a signup through the same
// rules + write as the add endpoint (admin, so only canceled / excluded
// stop one), then sends each person ONE email (Mew 11/30 Q7).
const publishHandler = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "POST")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  if (!(await isAdmin(session.shiftboardId)))
    return res.status(403).json({ statusCode: 403, message: "Admin required" });

  const [drafts] = await pool.query<RowDataPacket[]>(
    "SELECT shiftboard_id, time_position_id FROM op_lead_assignments"
  );
  const added = new Map<number, number[]>();
  const skipped: string[] = [];
  for (const d of drafts) {
    const [shiftboardId, timePositionId] = [
      Number(d.shiftboard_id),
      Number(d.time_position_id),
    ];
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      // same capacity lock as the add endpoint
      await conn.query(
        "SELECT time_position_id FROM op_shift_time_position WHERE time_position_id = ? FOR UPDATE",
        [timePositionId]
      );
      const check = await checkShiftAdd(conn, {
        actorShiftboardId: session.shiftboardId,
        isOnPlaya: false,
        shiftboardId,
        timePositionId,
      });
      const why = check.notFound
        ? `unknown ${check.notFound}`
        : check.blockers[0]?.message;
      if (why) {
        // the draft stays, so the scheduler sees it
        await conn.rollback();
        skipped.push(`${shiftboardId} / ${timePositionId}: ${why}`);
        continue;
      }
      const gaveRoles = await insertSignup(
        conn,
        shiftboardId,
        timePositionId,
        check.isCheckedIn
      );
      await conn.query(
        "DELETE FROM op_lead_assignments WHERE shiftboard_id = ? AND time_position_id = ?",
        [shiftboardId, timePositionId]
      );
      await conn.commit();
      // #807: a given role may be a form's invite role
      if (gaveRoles) await sendFormInvites({ shiftboardId });
      added.set(shiftboardId, [
        ...(added.get(shiftboardId) ?? []),
        timePositionId,
      ]);
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  const warnings: string[] = [];
  for (const [shiftboardId, ids] of added) {
    // #807: and each position's lead training
    const emailed = [...ids];
    for (const id of ids) {
      try {
        const training = await enrollTrainee(shiftboardId, id);
        if (training === "none") {
          warnings.push(`${shiftboardId}: no lead training left to add`);
        } else if (training) emailed.push(training);
      } catch (err) {
        console.error(`[lead-round] training ${shiftboardId}:`, err);
        warnings.push(`${shiftboardId}: lead training not added`);
      }
    }
    try {
      await autoSetArrival(pool, shiftboardId);
    } catch (err) {
      console.error(`[lead-round] autoSetArrival ${shiftboardId}:`, err);
      warnings.push(`${shiftboardId}: arrival date not set`);
    }
    try {
      await notifyRoundAssignments(pool, shiftboardId, emailed);
    } catch (err) {
      console.error(`[lead-round] email ${shiftboardId}:`, err);
      warnings.push(`${shiftboardId}: email not queued`);
    }
  }
  return res.status(200).json({
    added: [...added.values()].reduce((n, ids) => n + ids.length, 0),
    people: added.size,
    skipped,
    warnings,
  });
};

export default withAuth(publishHandler);
