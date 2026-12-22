import type { RowDataPacket } from "mysql2";
import type { PoolConnection } from "mysql2/promise";
import type { NextApiRequest, NextApiResponse } from "next";

import { actorLabel } from "@/lib/actor";
import { NOW_PT, sanitizeContent, SLUG_RE, touchEditing } from "@/lib/content";
import { helpEntry } from "@/lib/helpIndex";
import { withContentEditor } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

const HISTORY_SQL = `SELECT c.id, c.html, c.base_html, c.is_draft, c.valid_from,
    c.valid_to, c.changed_by, v.playa_name, c.published_by, p.playa_name AS publisher
  FROM op_content c
  LEFT JOIN op_volunteers v ON v.shiftboard_id = c.changed_by
  LEFT JOIN op_volunteers p ON p.shiftboard_id = c.published_by
  WHERE c.slug = ?`;
// the open draft if there is one, else the live version
const HEAD_SQL = `${HISTORY_SQL} AND c.valid_to IS NULL
  ORDER BY c.is_draft DESC, c.id DESC LIMIT 1 FOR UPDATE`;
const toVersion = (r: RowDataPacket) => ({
  changedBy:
    r.changed_by == null ? null : actorLabel(r.changed_by, r.playa_name),
  // sanitised on save, and again on the way out
  html: sanitizeContent(r.html),
  id: r.id,
  isCurrent: r.valid_to == null,
  isDraft: Boolean(r.is_draft),
  publishedBy:
    r.published_by == null ? null : actorLabel(r.published_by, r.publisher),
  savedAt: r.valid_from,
});

// /api/content/[slug] (#795 / #873), SuperAdmin / ContentEditor:
// GET  → versions, newest first: [{ id, html, savedAt, changedBy, isDraft,
//      isCurrent, publishedBy }]. The live version: !isDraft && isCurrent;
//      the open draft: isDraft && isCurrent.
// PUT  { html, baseId } → saves the open draft (the live text is untouched).
//      baseId = the version the editor opened (draft, else live; null if
//      none). If someone saved since: 409 + { current }. Revert = PUT an old
//      version's html, then publish it.
// POST { publish: id } → the open draft `id` goes live (409 if it isn't the
//      open draft any more). { discard: id } → drops the open draft.
//      { reviewed: true } → (help sections) "I compared the published words
//      with today's built-in text"; keeps the words, records who and when.
// POST { editing: boolean } → heartbeat; returns { others: [{ name, since }] }
// run `work` in one transaction; it returns [status, json]. Only a 200
// commits.
const inTransaction = async (
  res: NextApiResponse,
  work: (conn: PoolConnection) => Promise<[number, object]>
) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [status, json] = await work(conn);
    await (status === 200 ? conn.commit() : conn.rollback());
    return res.status(status).json(json);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const contentSlug = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const slug = String(req.query.slug ?? "");
  // the release's text for a help section; null for any other copy
  const builtin = helpEntry(slug)?.builtin ?? null;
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
      return inTransaction(res, async (conn) => {
        // ponytail: FOR UPDATE locks the head row; two *first-ever* saves
        // of one slug can still race (no row to lock). Rare, and both rows
        // survive in history.
        const [cur] = await conn.query<RowDataPacket[]>(HEAD_SQL, [slug]);
        const head = cur[0];
        if ((head?.id ?? null) !== baseId) {
          return [
            409,
            {
              current: head ? toVersion(head) : null,
              message: "Someone else saved this section after you opened it.",
              statusCode: 409,
            },
          ];
        }
        // carried forward on every later save: only "reviewed" moves it, so a
        // typo fix can't silently mark a changed built-in text as dealt with
        const base = head ? head.base_html : builtin;
        if (head?.is_draft && head.html === clean) {
          return [200, { html: clean, id: head.id }];
        }
        if (head?.is_draft) {
          await conn.query(
            `UPDATE op_content SET valid_to = ${NOW_PT} WHERE id = ?`,
            [head.id]
          );
        }
        const [ins] = await conn.query(
          `INSERT INTO op_content
             (slug, html, base_html, is_draft, valid_from, changed_by)
           VALUES (?, ?, ?, TRUE, ${NOW_PT}, ?)`,
          [slug, clean, base, session.shiftboardId]
        );
        touchEditing(slug, session.shiftboardId, "", false);
        return [
          200,
          { html: clean, id: (ins as { insertId: number }).insertId },
        ];
      });
    }
    case "POST": {
      if (body.reviewed === true) {
        if (builtin === null) {
          return res
            .status(400)
            .json({ statusCode: 400, message: "Not a help section" });
        }
        return inTransaction(res, async (conn) => {
          const [cur] = await conn.query<RowDataPacket[]>(
            `SELECT id, html FROM op_content
             WHERE slug = ? AND valid_to IS NULL AND NOT is_draft FOR UPDATE`,
            [slug]
          );
          if (!cur[0]) {
            return [
              409,
              { message: "Nothing is published here.", statusCode: 409 },
            ];
          }
          // a new row rather than an update: history keeps who compared, when
          await conn.query(
            `UPDATE op_content SET valid_to = ${NOW_PT} WHERE id = ?`,
            [cur[0].id]
          );
          const [ins] = await conn.query(
            `INSERT INTO op_content (slug, html, base_html, is_draft,
               valid_from, changed_by, published_by)
             VALUES (?, ?, ?, FALSE, ${NOW_PT}, ?, ?)`,
            [slug, cur[0].html, builtin, session.shiftboardId, session.shiftboardId]
          );
          await conn.query(
            `UPDATE op_content SET base_html = ?
             WHERE slug = ? AND valid_to IS NULL AND is_draft`,
            [builtin, slug]
          );
          return [200, { id: (ins as { insertId: number }).insertId }];
        });
      }
      const draftId = body.publish ?? body.discard;
      if (draftId !== undefined) {
        if (!Number.isInteger(draftId)) {
          return res
            .status(400)
            .json({ statusCode: 400, message: "Need a draft id" });
        }
        return inTransaction(res, async (conn) => {
          const [cur] = await conn.query<RowDataPacket[]>(HEAD_SQL, [slug]);
          const head = cur[0];
          if (!head?.is_draft || head.id !== draftId) {
            return [
              409,
              {
                current: head ? toVersion(head) : null,
                message: "That draft changed or was already published.",
                statusCode: 409,
              },
            ];
          }
          if (body.discard !== undefined) {
            await conn.query(
              `UPDATE op_content SET valid_to = ${NOW_PT} WHERE id = ?`,
              [draftId]
            );
            return [200, { id: draftId }];
          }
          await conn.query(
            `UPDATE op_content SET valid_to = ${NOW_PT}
             WHERE slug = ? AND valid_to IS NULL AND NOT is_draft`,
            [slug]
          );
          await conn.query(
            `UPDATE op_content SET is_draft = FALSE, valid_from = ${NOW_PT},
               published_by = ? WHERE id = ?`,
            [session.shiftboardId, draftId]
          );
          return [200, { html: head.html, id: draftId }];
        });
      }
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

export default withContentEditor(contentSlug);
