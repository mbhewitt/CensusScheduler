import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { cleanState, type GameModule, isComplete } from "@/lib/samplingGame";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/training/game/{gate|airport} (#911): the signed-in volunteer's saved
// sampling-game progress. PUT saves it; the first save that completes the
// module records completed_at and grants the module's role (migration 042),
// which a Random Sampler position can later require.
//   GET → { state | null, completedAt | null }
//   PUT { state } → { completedAt | null }
const ROLE: Record<GameModule, number> = { airport: 2000049, gate: 2000048 };

const game = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const m = req.query.module as GameModule;
  if (!(m in ROLE)) {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const id = session.shiftboardId;
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT state, DATE_FORMAT(completed_at, '%Y-%m-%dT%H:%i:%sZ') AS completed_at
     FROM op_game_progress WHERE shiftboard_id = ? AND module = ?`,
    [id, m]
  );

  if (req.method === "GET") {
    return res.status(200).json({
      completedAt: row?.completed_at ?? null,
      state: row
        ? cleanState(
            m,
            typeof row.state === "string" ? JSON.parse(row.state) : row.state
          )
        : null,
    });
  }

  if (req.method === "PUT") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    const state = cleanState(m, body?.state);
    if (!state) {
      return res.status(400).json({ statusCode: 400, message: "Bad state" });
    }
    const finishing = !row?.completed_at && isComplete(m, state);
    await pool.query(
      `INSERT INTO op_game_progress (shiftboard_id, module, state, completed_at)
       VALUES (?, ?, ?, IF(?, UTC_TIMESTAMP(), NULL))
       ON DUPLICATE KEY UPDATE state = VALUES(state),
         completed_at = COALESCE(completed_at, VALUES(completed_at))`,
      [id, m, JSON.stringify(state), finishing]
    );
    if (finishing) {
      await pool.query(
        `INSERT INTO op_volunteer_roles
           (changed_by, shiftboard_id, role_id, add_role, remove_role)
         VALUES (${actor()}, ?, ?, true, false)
         ON DUPLICATE KEY UPDATE changed_by = VALUES(changed_by),
           add_role = true, remove_role = false`,
        [id, ROLE[m]]
      );
    }
    const [[saved]] = await pool.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(completed_at, '%Y-%m-%dT%H:%i:%sZ') AS completed_at
       FROM op_game_progress WHERE shiftboard_id = ? AND module = ?`,
      [id, m]
    );
    return res.status(200).json({ completedAt: saved.completed_at });
  }

  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
};

export default withAuth(game);
