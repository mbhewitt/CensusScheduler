import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isFormEditor } from "@/lib/authz";
import { seesResults } from "@/lib/formResults";
import { sanitizeContent } from "@/lib/content";
import {
  checkAnswers,
  checkDecisions,
  checkQuestions,
  type IFormQuestion,
  tidyQuestions,
} from "@/lib/forms";
import { sendFormInvites } from "@/lib/formInvites";
import {
  canSeeSql,
  FORM_COLS,
  parseBody,
  parseJson,
  toForm,
} from "@/lib/formsDb";
import { withAuth } from "@/lib/withAuth";
import { PUBLISH_HEADER } from "@/lib/drafts";
import { pool } from "lib/database";

const DATETIME_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;

// /api/forms/[formId] (#844)
// GET   → { form, answers } — answers = the signed-in volunteer's, or null.
//         Drafts are FormEditor only (the preview is the leadership review step).
// PUT   { answers } → save the signed-in volunteer's answers; open forms only.
//         Editable until the form closes.
//         GET ?for=<id> (editors and results roles): that volunteer's answers
//         and answersFrom = their name, to read only. They also get
//         removedQuestions, to head the answers kept for removed questions.
// PATCH (SuperAdmin / FormEditor) { title?, intro?, questions?, status?,
//         opensAt?, closesAt?, inviteRoleIds?, hiddenRoleIds?, resultsRoleIds?, decisions? }; then sends any
//         invite emails now due (lib/formInvites)
// #1062: questions since removed, by the text they last had (the form's history)
const removedQuestions = async (formId: number, now: IFormQuestion[]) => {
  const [versions] = await pool.query<RowDataPacket[]>(
    `SELECT questions FROM op_forms FOR SYSTEM_TIME ALL
    WHERE form_id = ? ORDER BY ROW_END`,
    [formId]
  );
  const asked = new Set(answerableIds(now));
  const gone = new Map<string, string>();
  for (const v of versions)
    for (const q of parseJson<IFormQuestion[]>(v.questions, []))
      if (q.type !== "info" && !asked.has(q.id)) gone.set(q.id, q.label);
  return [...gone].map(([id, label]) => ({ id, label }));
};
const answerableIds = (questions: IFormQuestion[]) =>
  questions.filter((q) => q.type !== "info").map((q) => q.id);

const form = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const formId = Number(req.query.formId);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${FORM_COLS}, ${canSeeSql(session.shiftboardId)} AS can_see
    FROM op_forms f WHERE f.form_id = ?`,
    [formId]
  );
  const found = rows[0] && toForm(rows[0]);
  const notFound = () =>
    res.status(404).json({ statusCode: 404, message: "Not found" });
  if (!found) return notFound();
  // volunteers only reach published forms they're invited to / not hidden from
  const canSee = found.status === "published" && Boolean(rows[0].can_see);

  switch (req.method) {
    case "GET": {
      // #1062: ?for=<id> reads that volunteer's answers, for the people who
      // may read this form's answers (editors and results roles)
      const results = await seesResults(session.shiftboardId, formId);
      const who = Number(req.query.for ?? session.shiftboardId);
      let answersFrom: string | undefined;
      if (who !== session.shiftboardId) {
        if (!results || !Number.isSafeInteger(who))
          return res
            .status(403)
            .json({ statusCode: 403, message: "Forbidden" });
        const [person] = await pool.query<RowDataPacket[]>(
          "SELECT playa_name, world_name FROM op_volunteers WHERE shiftboard_id = ?",
          [who]
        );
        if (!person[0]) return notFound();
        answersFrom =
          person[0].playa_name || person[0].world_name || `#${who}`;
      }
      // FormEditors and the results audience (#940 R1) see it as well
      if (
        !canSee &&
        !(await isFormEditor(session.shiftboardId)) &&
        !(
          found.status === "published" &&
          (await seesResults(session.shiftboardId, formId))
        )
      )
        return notFound();
      const [mine] = await pool.query<RowDataPacket[]>(
        `SELECT answers FROM op_form_responses
        WHERE form_id = ? AND shiftboard_id = ?`,
        [formId, who]
      );
      return res.status(200).json({
        ...(answersFrom && { answersFrom }),
        ...(results && {
          removedQuestions: await removedQuestions(formId, found.questions),
        }),
        answers: mine[0] ? parseJson(mine[0].answers, {}) : null,
        form: found,
      });
    }
    case "PUT": {
      if (!canSee) return notFound();
      // ?for= reads someone's answers; a save is only ever your own
      if (req.query.for && Number(req.query.for) !== session.shiftboardId)
        return res.status(403).json({
          statusCode: 403,
          message: "Only they can change their answers.",
        });
      if (!found.isOpen)
        return res
          .status(409)
          .json({ statusCode: 409, message: "This form isn't open." });
      const checked = checkAnswers(
        found.questions,
        parseBody(req.body).answers
      );
      if ("error" in checked)
        return res
          .status(400)
          .json({ statusCode: 400, message: checked.error });
      // #1062: answers to questions no longer on the form stay: an editor
      // removed the question, the volunteer did not take the answer back
      const [mine] = await pool.query<RowDataPacket[]>(
        `SELECT answers FROM op_form_responses
        WHERE form_id = ? AND shiftboard_id = ?`,
        [formId, session.shiftboardId]
      );
      const asked = new Set(answerableIds(found.questions));
      const kept = Object.fromEntries(
        Object.entries(
          parseJson<Record<string, unknown>>(mine[0]?.answers, {})
        ).filter(([id]) => !asked.has(id))
      );
      await pool.query(
        `INSERT INTO op_form_responses (form_id, shiftboard_id, answers, changed_by)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE answers = VALUES(answers),
          submitted_at = CURRENT_TIMESTAMP, changed_by = VALUES(changed_by)`,
        [
          formId,
          session.shiftboardId,
          JSON.stringify({ ...kept, ...checked.answers }),
          session.shiftboardId,
        ]
      );
      return res.status(200).json({ answers: checked.answers });
    }
    case "PATCH": {
      if (!(await isFormEditor(session.shiftboardId)))
        return res.status(403).json({ statusCode: 403, message: "Forbidden" });
      const body = parseBody(req.body);
      // #907: once published, content edits go through Drafts; status is the
      // publish itself and stays direct. A draft-status form isn't live yet.
      if (
        found.status === "published" &&
        Object.keys(body).some((k) => k !== "status") &&
        !req.headers[PUBLISH_HEADER]
      )
        return res.status(409).json({
          statusCode: 409,
          message: "This form is published: changes save as a draft.",
        });
      const sets: string[] = [];
      const params: unknown[] = [];
      const bad = (message: string) =>
        res.status(400).json({ statusCode: 400, message });
      if (body.title !== undefined) {
        if (typeof body.title !== "string" || !body.title.trim())
          return bad("Title can't be blank.");
        sets.push("title = ?");
        params.push(body.title.trim());
      }
      if (body.intro !== undefined) {
        sets.push("intro = ?");
        params.push(sanitizeContent(String(body.intro)));
      }
      if (body.questions !== undefined) {
        const err = checkQuestions(body.questions);
        if (err) return bad(err);
        const questions = tidyQuestions(body.questions as IFormQuestion[]);
        // ponytail: questions stay editable after publishing; answers are
        // keyed by question id, so a removed question's answers stay in the
        // response rows (PUT keeps them) and the CSV. Lock it if editors trip
        // over this.
        sets.push("questions = ?");
        params.push(JSON.stringify(questions));
      }
      if (body.decisions !== undefined) {
        const err = checkDecisions(body.decisions);
        if (err) return bad(err);
        sets.push("decisions = ?");
        params.push(JSON.stringify(body.decisions));
      }
      if (body.status !== undefined) {
        if (body.status !== "draft" && body.status !== "published")
          return bad("Status is draft or published.");
        sets.push("status = ?");
        params.push(body.status);
      }
      for (const [key, col] of [
        ["opensAt", "opens_at"],
        ["closesAt", "closes_at"],
      ] as const) {
        const v = body[key];
        if (v === undefined) continue;
        if (v !== null && !(typeof v === "string" && DATETIME_RE.test(v)))
          return bad("Dates look like 2027-01-15 09:00 (Pacific).");
        sets.push(`${col} = ?`);
        params.push(v === null ? null : v.replace("T", " "));
      }
      for (const [key, col] of [
        ["inviteRoleIds", "invite_role_ids"],
        ["hiddenRoleIds", "hidden_role_ids"],
        ["resultsRoleIds", "results_role_ids"],
      ] as const) {
        const v = body[key];
        if (v === undefined) continue;
        if (!Array.isArray(v) || !v.every((id) => Number.isSafeInteger(id)))
          return bad("Roles must be a list of role ids.");
        sets.push(`${col} = ?`);
        params.push(v.length ? JSON.stringify([...new Set(v)]) : null);
      }
      if (!sets.length) return bad("Nothing to change.");
      await pool.query(
        `UPDATE op_forms SET ${sets.join(", ")}, changed_by = ? WHERE form_id = ?`,
        [...params, session.shiftboardId, formId]
      );
      await sendFormInvites({ formId });
      return res.status(200).json({ ok: true });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default withAuth(form);
