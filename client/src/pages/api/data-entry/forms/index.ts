import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { entryAccess, loadLayout, NOW_PT, sealContext } from "@/lib/dataEntry";
import { answersProblem } from "@/lib/dataEntry.logic";
import { entryKeyReady, seal } from "@/lib/entryCrypto";
import { withAuth } from "@/lib/withAuth";
import { isInt } from "@/lib/setupRules";
import { pool } from "lib/database";

// #734 POST {envelopeId, seq, answers, keyedMs}: save one keyed form (sealed)
// into an envelope this person started, on a data-entry laptop.
const forms = withAuth(async (req, res: NextApiResponse, session) => {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const access = await entryAccess(req, session);
  if (!access.key) {
    return res.status(403).json({
      statusCode: 403,
      message: "Keying works only on a data-entry laptop.",
    });
  }
  if (!entryKeyReady()) {
    return res
      .status(503)
      .json({ statusCode: 503, message: "No data key on this server." });
  }
  const { answers, envelopeId, keyedMs, seq } = JSON.parse(req.body);
  if (!isInt(envelopeId)) {
    return res
      .status(400)
      .json({ statusCode: 400, message: "Bad request body" });
  }
  const [[envelope]] = await pool.query<RowDataPacket[]>(
    "SELECT year FROM op_entry_envelope WHERE envelope_id = ? AND keyed_by = ?",
    [envelopeId, session.shiftboardId]
  );
  if (!envelope) {
    return res
      .status(404)
      .json({ statusCode: 404, message: "Not your envelope." });
  }
  const fields = await loadLayout(envelope.year);
  const problem =
    !Number.isInteger(seq) || seq < 1 || seq > 999
      ? "Form number 1–999."
      : answersProblem(fields ?? [], answers);
  if (problem) {
    return res.status(400).json({ statusCode: 400, message: problem });
  }
  const ms = Number.isInteger(keyedMs) && keyedMs > 0 ? keyedMs : null;
  try {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO op_entry_form
        (envelope_id, seq, answers, keyed_by, keyed_at, keyed_ms, changed_by)
      VALUES (?, ?, ?, ?, ${NOW_PT}, ?, ${actor()})`,
      [
        envelopeId,
        seq,
        seal(answers, sealContext(envelopeId, seq)),
        session.shiftboardId,
        ms,
      ]
    );
    return res.status(201).json({ formId: result.insertId });
  } catch (err) {
    if ((err as { code?: string })?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        statusCode: 409,
        message: `Form ${seq} is already in this envelope.`,
      });
    }
    throw err;
  }
});

export default forms;
