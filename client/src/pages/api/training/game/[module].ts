import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { cleanMastered, hasAll } from "@/lib/masteredSet";
import { cleanState, type GameModule, isComplete } from "@/lib/samplingGame";
import { ITEM_IDS as TAMER_IDS } from "@/lib/trafficTamer";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/training/game/{module} (#911): the signed-in volunteer's saved
// practice-game progress. PUT saves it; the first save that completes the
// module records completed_at and grants the module's role, which a position
// can later require.
//   GET → { state | null, completedAt | null }
//   PUT { state } → { completedAt | null }

// one module: its role, and how a state sent by the client is checked
const module_ = <T extends object>(
  role: number,
  clean: (v: unknown) => T | null,
  done: (s: T) => boolean
) => ({
  check: (v: unknown) => {
    const state = clean(v);
    return state && { complete: done(state), state };
  },
  role,
});

const sampling = (m: GameModule, role: number) =>
  module_(
    role,
    (v) => cleanState(m, v),
    (s) => isComplete(m, s)
  );

const MODULES: Record<string, ReturnType<typeof module_>> = {
  airport: sampling("airport", 2000049), // migration 042
  gate: sampling("gate", 2000048),
  // migration 158
  "traffic-tamer": module_(
    2000158,
    cleanMastered(TAMER_IDS),
    hasAll(TAMER_IDS)
  ),
};

const game = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const m = req.query.module as string;
  if (!Object.hasOwn(MODULES, m)) {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const { check, role } = MODULES[m];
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
        ? (check(
            typeof row.state === "string" ? JSON.parse(row.state) : row.state
          )?.state ?? null)
        : null,
    });
  }

  if (req.method === "PUT") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    const checked = check(body?.state);
    if (!checked) {
      return res.status(400).json({ statusCode: 400, message: "Bad state" });
    }
    const finishing = !row?.completed_at && checked.complete;
    await pool.query(
      `INSERT INTO op_game_progress (shiftboard_id, module, state, completed_at)
       VALUES (?, ?, ?, IF(?, UTC_TIMESTAMP(), NULL))
       ON DUPLICATE KEY UPDATE state = VALUES(state),
         completed_at = COALESCE(completed_at, VALUES(completed_at))`,
      [id, m, JSON.stringify(checked.state), finishing]
    );
    if (finishing) {
      await pool.query(
        `INSERT INTO op_volunteer_roles
           (changed_by, shiftboard_id, role_id, add_role, remove_role)
         VALUES (${actor()}, ?, ?, true, false)
         ON DUPLICATE KEY UPDATE changed_by = VALUES(changed_by),
           add_role = true, remove_role = false`,
        [id, role]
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
