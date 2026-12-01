import type { RowDataPacket } from "mysql2";
import type { NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import {
  entryAccess,
  LED_BY_SQL,
  loadForms,
  loadLayout,
  sealContext,
} from "@/lib/dataEntry";
import { answersProblem } from "@/lib/dataEntry.logic";
import { entryKeyReady, seal } from "@/lib/entryCrypto";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #734 one keyed form.
// GET: the keyer, a lead of the shift it was keyed on, or a viewer.
// PATCH {answers} / DELETE: the keyer or that lead, on a data-entry laptop.
// Every change keeps the old version (system versioning, changed_by).
const form = withAuth(async (req, res: NextApiResponse, session) => {
  if (!entryKeyReady()) {
    return res
      .status(503)
      .json({ statusCode: 503, message: "No data key on this server." });
  }
  const formId = Number(req.query.formId);
  const me = session.shiftboardId;
  const access = await entryAccess(req, session);
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT f.envelope_id, f.seq, f.keyed_by, e.year,
      ${LED_BY_SQL} AS led
    FROM op_entry_form AS f
    JOIN op_entry_envelope AS e ON e.envelope_id = f.envelope_id
    WHERE f.form_id = ? AND NOT f.remove_form`,
    [me, formId]
  );
  if (!row) {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const mine = Number(row.keyed_by) === me;
  const canEdit = (mine && access.key) || (Boolean(row.led) && access.lead);

  if (req.method === "GET") {
    const canSee =
      (mine && access.device) ||
      (Boolean(row.led) && access.device) ||
      access.view;
    if (!canSee && !canEdit) {
      return res.status(403).json({ statusCode: 403, message: "Not allowed" });
    }
    const [found] = await loadForms("f.form_id = ?", [formId]);
    return res.status(200).json({ ...found, canEdit });
  }

  if (!canEdit) {
    return res.status(403).json({
      statusCode: 403,
      message: "Only the keyer or their shift lead, on a data-entry laptop.",
    });
  }
  if (req.method === "PATCH") {
    const { answers } = JSON.parse(req.body);
    const problem = answersProblem((await loadLayout(row.year)) ?? [], answers);
    if (problem) {
      return res.status(400).json({ statusCode: 400, message: problem });
    }
    await pool.query(
      `UPDATE op_entry_form SET answers = ?, changed_by = ${actor()}
      WHERE form_id = ?`,
      [seal(answers, sealContext(row.envelope_id, row.seq)), formId]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }
  if (req.method === "DELETE") {
    await pool.query(
      `UPDATE op_entry_form SET remove_form = true, changed_by = ${actor()}
      WHERE form_id = ?`,
      [formId]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }
  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
});

export default form;
