import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { NOTE_MAX } from "@/constants";
import { actor } from "@/lib/actor";
import { selectNotes } from "@/lib/notes";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

const KINDS = ["general", "next_shift"];

const fail = (res: NextApiResponse, statusCode: number, message: string) =>
  res.status(statusCode).json({ statusCode, message });

// #744: notes about a shift as a whole. GET returns this shift's notes and
// those from earlier shifts of the same type; POST appends one. There is no
// edit or delete: one person can never overwrite another's words.
const shiftNotes = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const shiftTimesId = Number(req.query.timeId);
  if (!Number.isSafeInteger(shiftTimesId))
    return fail(res, 404, "Shift not found.");
  const onPlaya = isOnPlayaRequest(req.cookies);
  const ctx = { onPlaya, shiftTimesId };

  switch (req.method) {
    case "GET": {
      if (!(await can(session, "shift_notes:view", ctx)))
        return fail(res, 403, "Only shift leads and coordinators read these.");
      const [notes, canWrite, canReviewAll] = await Promise.all([
        selectNotes(
          `st.shift_name_id = (SELECT shift_name_id FROM op_shift_times WHERE shift_times_id = ?)
           AND st.start_time <= (SELECT start_time FROM op_shift_times WHERE shift_times_id = ?)`,
          [shiftTimesId, shiftTimesId]
        ),
        can(session, "shift_notes:write", ctx),
        // a grant that isn't tied to this shift
        can(session, "shift_notes:view", { onPlaya }),
      ]);
      return res.status(200).json({ canReviewAll, canWrite, notes });
    }
    case "POST": {
      if (!(await can(session, "shift_notes:write", ctx)))
        return fail(res, 403, "Only shift leads and coordinators add these.");
      let body: { clientKey?: unknown; kind?: unknown; note?: unknown } = {};
      try {
        body = JSON.parse(req.body) ?? {};
      } catch {
        // fails validation below
      }
      const { clientKey, kind } = body;
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if (
        !note ||
        note.length > NOTE_MAX ||
        typeof kind !== "string" ||
        !KINDS.includes(kind) ||
        typeof clientKey !== "string" ||
        !/^[\w-]{8,64}$/.test(clientKey)
      )
        return fail(res, 400, `Write 1 to ${NOTE_MAX} characters.`);
      // INSERT … SELECT: no note on a shift that doesn't exist
      const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO op_notes (changed_by, shift_times_id, kind, note, client_key)
         SELECT ${actor()}, shift_times_id, ?, ?, ?
         FROM op_shift_times
         WHERE shift_times_id = ? AND NOT remove_shift_time
         ON DUPLICATE KEY UPDATE op_notes.changed_by = op_notes.changed_by`,
        [kind, note, clientKey, shiftTimesId]
      );
      if (!result.affectedRows) {
        // nothing inserted: a retry of a save that already landed, or no shift
        const [saved] = await pool.query<RowDataPacket[]>(
          "SELECT 1 FROM op_notes WHERE client_key = ? AND shift_times_id = ? AND note = ?",
          [clientKey, shiftTimesId, note]
        );
        if (!saved.length)
          return fail(res, 404, "Shift not found.");
      }
      return res.status(200).json({ statusCode: 200, message: "OK" });
    }
    default:
      return fail(res, 405, "Method not allowed");
  }
};

export default withAuth(shiftNotes);
