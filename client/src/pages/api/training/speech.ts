import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isSite, missedPoints, pointsFor } from "@/lib/samplingSpeech";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/training/speech (#969): that the signed-in volunteer has practised the
// sampling speech. Only the ticked checklist comes here, never the recording.
// Shares op_game_progress (module "speech") with the sampling games.
//   GET → { completedAt | null }
//   POST { site, points } → { completedAt }  (400 unless every point is ticked)
const speech = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const id = session.shiftboardId;
  if (req.method === "POST") {
    let body = req.body;
    try {
      if (typeof body === "string") body = JSON.parse(body);
    } catch {
      body = null;
    }
    const { points, site } = body ?? {};
    if (
      !isSite(site) ||
      !Array.isArray(points) ||
      missedPoints(site, points).length
    ) {
      return res
        .status(400)
        .json({ statusCode: 400, message: "Tick every point first" });
    }
    // the first completion date is the one that stays
    await pool.query(
      `INSERT INTO op_game_progress (shiftboard_id, module, state, completed_at)
       VALUES (?, 'speech', ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE state = VALUES(state)`,
      [id, JSON.stringify({ points: pointsFor(site).map((p) => p.id), site })]
    );
  } else if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(completed_at, '%Y-%m-%dT%H:%i:%sZ') AS completed_at
     FROM op_game_progress WHERE shiftboard_id = ? AND module = 'speech'`,
    [id]
  );
  return res.status(200).json({ completedAt: row?.completed_at ?? null });
};

export default withAuth(speech);
