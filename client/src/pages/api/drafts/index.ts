import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actorLabel } from "@/lib/actor";
import { isFormEditor } from "@/lib/authz";
import { isDraftPath } from "@/lib/drafts";
import { formPatchProblem } from "@/lib/forms";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { shiftTypeProblem } from "@/lib/setupRules";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// Drafts of setup edits (#907, Mew 2026-11-29). SuperAdmins + FormEditors
// (isFormEditor covers both) save, list and discard them; publishing is the
// client replaying `after` to `path` with the publish header, so the route's
// own checks and emails run as the publisher, then DELETE here.
//   GET    /api/drafts[?prefix=/api/shifts/types/12] → pending drafts
//   POST   /api/drafts { path, method, label, before, after } → saved
//   DELETE /api/drafts?id=                            → discarded / published
const METHODS = ["DELETE", "PATCH", "POST", "PUT"];
// #1057, #1062: a shift type, one of its times, or a form
const ONE_DRAFT = /^\/api\/(shifts\/types\/\d+(\/times\/\d+)?|forms\/\d+)$/;
// #1062: a draft that could never publish is refused when it is saved
// ponytail: whole shift types and forms; the other editors' drafts are checked
// by their own route at publish
const draftProblem = (path: string, method: string, after: unknown) => {
  const body = (after ?? {}) as Record<string, unknown>;
  if (method === "PATCH" && /^\/api\/forms\/\d+$/.test(path)) {
    return formPatchProblem(body);
  }
  const isType =
    method === "POST"
      ? path === "/api/shifts/types"
      : method === "PATCH" && /^\/api\/shifts\/types\/\d+$/.test(path);
  return isType
    ? shiftTypeProblem(body as Parameters<typeof shiftTypeProblem>[0])
    : null;
};
// MariaDB JSON is LONGTEXT, so it comes back as a string
const json = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);

const drafts = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  // #940: without FormEditor, shift_setup:update (ShiftEditor) still works
  // on shift drafts, and only those
  const shiftsOnly = !(await isFormEditor(session.shiftboardId));
  if (
    shiftsOnly &&
    !(await can(session, "shift_setup:update", {
      onPlaya: isOnPlayaRequest(req.cookies),
    }))
  ) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }
  const SHIFTS = "/api/shifts/";

  if (req.method === "GET") {
    let prefix = String(req.query.prefix ?? "");
    if (shiftsOnly && !prefix.startsWith(SHIFTS)) prefix = SHIFTS;
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT d.draft_id, d.path, d.method, d.label, d.before_json,
         d.after_json, d.changed_by, v.playa_name,
         DATE_FORMAT(d.saved_at, '%Y-%m-%dT%H:%i:%sZ') AS saved_at
       FROM op_drafts d
       LEFT JOIN op_volunteers v ON v.shiftboard_id = d.changed_by
       WHERE d.path LIKE ?
       ORDER BY d.saved_at DESC, d.draft_id DESC`,
      [`${prefix.replace(/[\\%_]/g, "\\$&")}%`]
    );
    return res.status(200).json(
      rows.map((r) => ({
        after: json(r.after_json),
        before: json(r.before_json),
        by: actorLabel(r.changed_by, r.playa_name),
        id: r.draft_id,
        label: r.label,
        method: r.method,
        path: r.path,
        savedAt: r.saved_at,
      }))
    );
  }

  if (req.method === "POST") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    const { after = null, before = null, label, method, path } = body ?? {};
    if (
      typeof path !== "string" ||
      !isDraftPath(path) ||
      (shiftsOnly && !path.startsWith(SHIFTS)) ||
      !METHODS.includes(method) ||
      typeof label !== "string" ||
      !label.trim()
    ) {
      return res.status(400).json({ statusCode: 400, message: "Bad draft" });
    }
    const problem = draftProblem(path, method, after);
    if (problem) {
      return res.status(400).json({ statusCode: 400, message: problem });
    }
    // #1057: these editors open on the published version, so a second edit
    // would drop the first one's changes without anyone seeing
    if (method === "PATCH" && ONE_DRAFT.test(path)) {
      const [[waiting]] = await pool.query<RowDataPacket[]>(
        `SELECT d.changed_by, v.playa_name
         FROM op_drafts d
         LEFT JOIN op_volunteers v ON v.shiftboard_id = d.changed_by
         WHERE d.path = ? AND d.method = 'PATCH' LIMIT 1`,
        [path]
      );
      if (waiting) {
        return res.status(409).json({
          statusCode: 409,
          message: `A draft of this is already waiting, saved by ${actorLabel(waiting.changed_by, waiting.playa_name)}. Publish or discard it before you save a new one.`,
        });
      }
    }
    // one pending change per row: a newer draft of the same edit replaces
    // it (creates can't clash, so they always add)
    if (method !== "POST") {
      await pool.query("DELETE FROM op_drafts WHERE path = ? AND method = ?", [
        path,
        method,
      ]);
    }
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO op_drafts (path, method, label, before_json, after_json, changed_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        path,
        method,
        label.trim().slice(0, 255),
        before === null ? null : JSON.stringify(before),
        after === null ? null : JSON.stringify(after),
        session.shiftboardId,
      ]
    );
    return res.status(201).json({ draft: true, id: result.insertId });
  }

  if (req.method === "DELETE") {
    await pool.query(
      `DELETE FROM op_drafts WHERE draft_id = ?${shiftsOnly ? " AND path LIKE '/api/shifts/%'" : ""}`,
      [Number(req.query.id)]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }

  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
};

export default withAuth(drafts);
