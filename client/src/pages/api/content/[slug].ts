import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actorLabel } from "@/lib/actor";
import { NOW_PT, sanitizeContent, SLUG_RE, touchEditing } from "@/lib/content";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

const HISTORY_SQL = `SELECT c.id, c.html, c.valid_from, c.changed_by, v.playa_name
  FROM op_content c LEFT JOIN op_volunteers v ON v.shiftboard_id = c.changed_by
  WHERE c.slug = ?`;
const toVersion = (r: RowDataPacket) => ({
  changedBy:
    r.changed_by == null ? null : actorLabel(r.changed_by, r.playa_name),
  html: r.html,
  id: r.id,
  savedAt: r.valid_from,
});

// /api/content/[slug] (#795 / #873), SuperAdmin only:
// GET  → versions, newest first: [{ id, html, savedAt, changedBy }]
// PUT  { html, baseId } → saves a new version. baseId = the version id the
//      editor opened (null if none). If someone saved since: 409 + { current }.
//      Revert = PUT an old version's html.
// POST { editing: boolean } → heartbeat; returns { others: [{ name, since }] }
const contentSlug = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const slug = String(req.query.slug ?? "");
  if (!SLUG_RE.test(slug)) {
    return res.status(400).json({ statusCode: 400, message: "Bad slug" });
  }
  let body: Record<string, unknown> = {};
  if (req.method === "PUT" || req.method === "POST") {
    try {
      body =
        typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    } catch {
      return res.status(400).json({ statusCode: 400, message: "Bad JSON" });
    }
  }

  switch (req.method) {
    case "GET": {
      const [rows] = await pool.query<RowDataPacket[]>(
        `${HISTORY_SQL} ORDER BY c.id DESC`,
        [slug]
      );
      return res.status(200).json(rows.map(toVersion));
    }
    case "PUT": {
      const { baseId, html } = body;
      if (
        typeof html !== "string" ||
        (baseId !== null && !Number.isInteger(baseId))
      ) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Need html and baseId" });
      }
      const clean = sanitizeContent(html);
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        // ponytail: FOR UPDATE locks the current row; two *first-ever* saves
        // of one slug can still race (no row to lock). Rare, and both rows
        // survive in history.
        const [cur] = await conn.query<RowDataPacket[]>(
          `${HISTORY_SQL} AND c.valid_to IS NULL ORDER BY c.id DESC LIMIT 1 FOR UPDATE`,
          [slug]
        );
        const current = cur[0];
        if ((current?.id ?? null) !== baseId) {
          await conn.rollback();
          return res.status(409).json({
            current: current ? toVersion(current) : null,
            message: "Someone else saved this section after you opened it.",
            statusCode: 409,
          });
        }
        if (current && current.html === clean) {
          await conn.rollback();
          return res.status(200).json({ html: clean, id: current.id });
        }
        if (current) {
          await conn.query(
            `UPDATE op_content SET valid_to = ${NOW_PT} WHERE id = ?`,
            [current.id]
          );
        }
        const [ins] = await conn.query(
          `INSERT INTO op_content (slug, html, valid_from, changed_by)
           VALUES (?, ?, ${NOW_PT}, ?)`,
          [slug, clean, session.shiftboardId]
        );
        await conn.commit();
        touchEditing(slug, session.shiftboardId, "", false);
        return res
          .status(200)
          .json({ html: clean, id: (ins as { insertId: number }).insertId });
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }
    case "POST": {
      const [who] = await pool.query<RowDataPacket[]>(
        "SELECT playa_name FROM op_volunteers WHERE shiftboard_id = ?",
        [session.shiftboardId]
      );
      const others = touchEditing(
        slug,
        session.shiftboardId,
        who[0]?.playa_name || `#${session.shiftboardId}`,
        body.editing === true
      );
      return res.status(200).json({ others });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default withSuperAdmin(contentSlug);
