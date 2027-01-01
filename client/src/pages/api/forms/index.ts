import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isFormEditor, isOwnerOrAdmin } from "@/lib/authz";
import { resultsFormIds } from "@/lib/formResults";
import { canSeeSql, FORM_COLS, parseBody, toForm } from "@/lib/formsDb";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/forms (#844)
// GET              → the open forms for the signed-in volunteer, with
//                    submittedAt (checklist). ?for=<id>: that volunteer's
//                    (owner or admin). ?all=1 (FormEditor): every form, every year.
// POST (SuperAdmin / FormEditor) { slug, year, title } → new draft. Questions, intro, decisions and the
//                    role it gives are copied from the latest earlier year of the same slug.
const forms = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  switch (req.method) {
    case "GET": {
      if (req.query.all) {
        // FormEditors: every form; else the forms whose results they see
        // (#940 R1)
        const ids = await resultsFormIds(session.shiftboardId);
        if (ids !== "all" && !ids.size)
          return res
            .status(403)
            .json({ statusCode: 403, message: "Forbidden" });
        const [rows] = await pool.query<RowDataPacket[]>(
          `SELECT ${FORM_COLS} FROM op_forms f ORDER BY f.year DESC, f.slug`
        );
        return res
          .status(200)
          .json(
            rows.map(toForm).filter((f) => ids === "all" || ids.has(f.formId))
          );
      }
      const who = Number(req.query.for ?? session.shiftboardId);
      if (!Number.isSafeInteger(who) || !(await isOwnerOrAdmin(session, who)))
        return res.status(403).json({ statusCode: 403, message: "Forbidden" });
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT ${FORM_COLS}, r.submitted_at,
          EXISTS (SELECT 1 FROM op_volunteer_roles g
            WHERE g.shiftboard_id = ? AND g.role_id = f.grant_role_id
              AND NOT g.remove_role) AS has_role
        FROM op_forms f
        LEFT JOIN op_form_responses r
          ON r.form_id = f.form_id AND r.shiftboard_id = ?
        WHERE ${canSeeSql(who)}
        HAVING is_open
        ORDER BY f.opens_at, f.form_id`,
        [who, who]
      );
      return res.status(200).json(rows.map(toForm));
    }
    case "POST": {
      if (!(await isFormEditor(session.shiftboardId)))
        return res.status(403).json({ statusCode: 403, message: "Forbidden" });
      const { slug, title, year } = parseBody(req.body);
      if (
        typeof slug !== "string" ||
        !/^[a-z0-9-]{1,40}$/.test(slug) ||
        !Number.isInteger(year) ||
        typeof title !== "string" ||
        !title.trim()
      )
        return res
          .status(400)
          .json({ statusCode: 400, message: "Need slug, year and title" });
      const [prev] = await pool.query<RowDataPacket[]>(
        `SELECT intro, questions, decisions, grant_role_id FROM op_forms
        WHERE slug = ? AND year < ? ORDER BY year DESC LIMIT 1`,
        [slug, year]
      );
      const questions = prev[0]?.questions ?? "[]";
      try {
        const [ins] = await pool.query(
          `INSERT INTO op_forms (slug, year, title, intro, questions, decisions, grant_role_id, changed_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            slug,
            year,
            title.trim(),
            prev[0]?.intro ?? "",
            questions,
            prev[0]?.decisions ?? null,
            prev[0]?.grant_role_id ?? null,
            session.shiftboardId,
          ]
        );
        return res
          .status(201)
          .json({ formId: (ins as { insertId: number }).insertId });
      } catch (err) {
        if ((err as { code?: string }).code === "ER_DUP_ENTRY")
          return res.status(409).json({
            statusCode: 409,
            message: `There is already a ${slug} form for ${year}.`,
          });
        throw err;
      }
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default withAuth(forms);
