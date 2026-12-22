import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isOnPlayaRequest } from "@/lib/onPlaya";
import { canOnPosition } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// UX-08: the signed-in author's unsaved review of one person on one shift.
// The author is always the session, never the request, so nobody (Admins
// included) reads another person's draft here.
const reviewDrafts = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const source = req.method === "GET" ? req.query : JSON.parse(req.body);
  const subject = Number(source.shiftboardId);
  const timePositionId = Number(source.timePositionId);
  // the same rule as saving the review (components/api/shiftVolunteers.ts)
  if (
    !subject ||
    !timePositionId ||
    subject === session.shiftboardId ||
    !(await canOnPosition(session, "reviews:write", {
      onPlaya: isOnPlayaRequest(req.cookies),
      subjectShiftboardId: subject,
      timePositionId,
    }))
  ) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }
  const key = [session.shiftboardId, subject, timePositionId];
  const where = "author_id = ? AND shiftboard_id = ? AND time_position_id = ?";
  const ok = () => res.status(200).json({ statusCode: 200, message: "OK" });

  switch (req.method) {
    case "GET": {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT notes, rating FROM op_review_drafts
        WHERE ${where} AND updated_at > NOW() - INTERVAL 7 DAY`,
        key
      );
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).json({ draft: rows[0] ?? null });
    }

    case "PUT": {
      const { notes } = source;
      const rating = source.rating == null ? null : Number(source.rating);
      if (
        typeof notes !== "string" ||
        notes.length > 2000 ||
        (rating !== null && ![1, 2, 3, 4, 5].includes(rating))
      ) {
        return res.status(400).json({ statusCode: 400, message: "Bad draft" });
      }
      await pool.query(
        "DELETE FROM op_review_drafts WHERE updated_at <= NOW() - INTERVAL 7 DAY"
      );
      await pool.query(
        `REPLACE INTO op_review_drafts
          (author_id, shiftboard_id, time_position_id, notes, rating, updated_at)
        VALUES (?, ?, ?, ?, ?, NOW())`,
        [...key, notes, rating]
      );
      return ok();
    }

    case "DELETE": {
      await pool.query(`DELETE FROM op_review_drafts WHERE ${where}`, key);
      return ok();
    }

    default:
      return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
};

export default withAuth(reviewDrafts);
