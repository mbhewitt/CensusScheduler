import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isFormEditor } from "@/lib/authz";
import { seesResults } from "@/lib/formResults";
import { parseJson } from "@/lib/formsDb";
import { involvementScores } from "@/lib/involvementScore";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/forms/[formId]/responses (#844), SuperAdmin / FormEditor and the
// form's results roles (#940 R1): every answer to one
// form, with who gave it. Totals and the CSV are worked out on the page.
const responses = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "GET")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  if (!(await seesResults(session.shiftboardId, Number(req.query.formId))))
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  const isEditor = await isFormEditor(session.shiftboardId);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT r.shiftboard_id, r.answers, r.submitted_at, v.playa_name, v.world_name
    FROM op_form_responses r
    LEFT JOIN op_volunteers v ON v.shiftboard_id = r.shiftboard_id
    WHERE r.form_id = ?
    ORDER BY r.submitted_at`,
    [Number(req.query.formId)]
  );
  const [decided] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id, decision_key, value FROM op_form_decisions
    WHERE form_id = ? AND value IS NOT NULL`,
    [Number(req.query.formId)]
  );
  const decisionsOf = (id: number) =>
    Object.fromEntries(
      decided
        .filter((d) => d.shiftboard_id === id)
        .map((d) => [d.decision_key, d.value])
    );
  const [form] = await pool.query<RowDataPacket[]>(
    "SELECT year FROM op_forms WHERE form_id = ?",
    [Number(req.query.formId)]
  );
  // #771: admin-only (credit is never an incentive), so FormEditors only
  const scores = isEditor
    ? await involvementScores(
        rows.map((r) => r.shiftboard_id),
        form[0]?.year ?? new Date().getFullYear()
      )
    : new Map<number, number>();
  return res.status(200).json(
    rows.map((r) => ({
      answers: parseJson(r.answers, {}),
      decisions: decisionsOf(r.shiftboard_id),
      playaName: r.playa_name ?? "",
      score: scores.get(r.shiftboard_id) ?? 0,
      shiftboardId: r.shiftboard_id,
      submittedAt: r.submitted_at,
      worldName: r.world_name ?? "",
    }))
  );
};

export default withAuth(responses);
