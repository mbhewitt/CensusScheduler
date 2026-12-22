import type { NextApiRequest, NextApiResponse } from "next";

import { parseBody } from "@/lib/formsDb";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { getSignupProblems } from "lib/checksDb";
import { getCspStandings } from "lib/cspDb";
import { pool } from "lib/database";

// /api/checks (#774, #439, #616), Admin only.
// GET: who is short on Census Shift Points, and which sign-up rules are tripped.
// PUT { shiftboardId, rule, note }: mark one reviewed. DELETE: take it back.
const checks = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method === "GET") {
    const [standings, problems] = await Promise.all([
      getCspStandings(pool),
      getSignupProblems(pool),
    ]);
    return res.status(200).json({
      problems,
      short: standings.filter((s) => s.earned < s.required),
    });
  }
  if (req.method !== "PUT" && req.method !== "DELETE")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });

  const { note = "", rule, shiftboardId } = parseBody(req.body);
  const id = Number(shiftboardId);
  if (typeof note !== "string" || note.length > 500)
    return res
      .status(400)
      .json({ statusCode: 400, message: "A note is at most 500 characters." });
  if (req.method === "DELETE") {
    await pool.query(
      `UPDATE op_check_reviews SET changed_by = ?, reviewed = false
       WHERE shiftboard_id = ? AND rule = ?`,
      [session.shiftboardId, id, String(rule)]
    );
    return res.status(200).json({ ok: true });
  }
  // the detail is read here, not taken from the browser
  const problem = id
    ? (await getSignupProblems(pool, id)).find((p) => p.rule === rule)
    : undefined;
  if (!problem)
    return res.status(404).json({
      statusCode: 404,
      message: "That is no longer flagged. Reload the page.",
    });
  await pool.query(
    `INSERT INTO op_check_reviews
       (shiftboard_id, rule, detail, note, changed_by)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE detail = VALUES(detail), note = VALUES(note),
       reviewed = true, changed_by = VALUES(changed_by)`,
    [id, problem.rule, problem.detail, note, session.shiftboardId]
  );
  return res.status(200).json({ ok: true });
};

export default withSuperAdmin(checks);
