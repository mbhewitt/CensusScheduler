import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { NOTICE_KINDS, NOTICE_TAG_RE, type NoticeKind } from "@/lib/notices";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// /api/notices (#882), SuperAdmin only. A notice's text is op_content
// notice.<tag> (edited through /api/content/[slug]); this lists and sets tags.
// GET → [{ tag, html, targets: [{ kind, id, label }] }], every notice that
//       has text or a tag
// PUT { kind, id, tags } → replaces that shift time / type / category /
//       position's tags
const LABEL_SQL = `CASE t.kind
    WHEN 'time' THEN (SELECT CONCAT(sn.shift_name, ' · ', COALESCE(d.datename, ''), ' ', COALESCE(st.start_time_text, st.start_time, ''))
      FROM op_shift_times st JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
      LEFT JOIN op_dates d ON d.date_id = st.start_date_id WHERE st.shift_times_id = t.target_id)
    WHEN 'type' THEN (SELECT shift_name FROM op_shift_name WHERE shift_name_id = t.target_id)
    WHEN 'category' THEN (SELECT shift_category FROM op_shift_category WHERE shift_category_id = t.target_id)
    WHEN 'position' THEN (SELECT position FROM op_position_type WHERE position_type_id = t.target_id)
  END`;

const notices = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET": {
      const [texts] = await pool.query<RowDataPacket[]>(
        "SELECT SUBSTRING(slug, 8) AS tag, html FROM op_content WHERE slug LIKE 'notice.%' AND valid_to IS NULL"
      );
      const [tags] = await pool.query<RowDataPacket[]>(
        `SELECT t.tag, t.kind, t.target_id AS id, ${LABEL_SQL} AS label
         FROM op_notice_tags t ORDER BY t.kind, label`
      );
      const byTag: Record<
        string,
        {
          html: string;
          tag: string;
          targets: { id: number; kind: string; label: string }[];
        }
      > = {};
      for (const { html, tag } of texts)
        byTag[tag] = { html, tag, targets: [] };
      for (const { id, kind, label, tag } of tags) {
        (byTag[tag] ??= { html: "", tag, targets: [] }).targets.push({
          id,
          kind,
          label: label ?? `#${id}`,
        });
      }
      return res
        .status(200)
        .json(Object.values(byTag).sort((a, b) => (a.tag < b.tag ? -1 : 1)));
    }
    case "PUT": {
      let body: Record<string, unknown>;
      try {
        body =
          typeof req.body === "string"
            ? JSON.parse(req.body || "{}")
            : req.body;
      } catch {
        return res.status(400).json({ statusCode: 400, message: "Bad JSON" });
      }
      const { id, kind, tags } = body;
      if (
        !NOTICE_KINDS.includes(kind as NoticeKind) ||
        !Number.isSafeInteger(id) ||
        (id as number) <= 0 ||
        !Array.isArray(tags) ||
        !tags.every((t) => typeof t === "string" && NOTICE_TAG_RE.test(t))
      ) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Need kind, id and tags" });
      }
      const keep = [...new Set(tags as string[])];
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        // stamp before the hard delete so row history records who (#620)
        const gone = `kind = ? AND target_id = ?${keep.length ? " AND tag NOT IN (?)" : ""}`;
        const args = keep.length ? [kind, id, keep] : [kind, id];
        await conn.query(
          `UPDATE op_notice_tags SET changed_by = ${actor()} WHERE ${gone}`,
          args
        );
        await conn.query(`DELETE FROM op_notice_tags WHERE ${gone}`, args);
        if (keep.length) {
          await conn.query(
            `INSERT IGNORE INTO op_notice_tags (kind, target_id, tag, changed_by) VALUES ?`,
            [keep.map((tag) => [kind, id, tag, Number(actor()) || null])]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
      return res.status(200).json({ id, kind, tags: keep });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default withSuperAdmin(notices);
