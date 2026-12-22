import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor, actorDevice, actorLabel } from "@/lib/actor";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// Change history for every system-versioned table (#620, roadmap item 9;
// Mew 2026-11-29: SuperAdmins read it, revert writes the old values as a NEW
// version, history is never rewound). Table and column names come from
// information_schema, never from the request, so they're safe to interpolate.
//   GET  /api/history                     → [{ table, rows }] tables you can pick
//   GET  /api/history?table=&from&to&person&key → newest 200 versions + diffs
//   POST /api/history { table, key, at }  → revert that row to that version

const META_COLS = new Set([
  "ROW_START",
  "ROW_END",
  "changed_by",
  "changed_device",
]);

interface Meta {
  cols: string[]; // data columns
  hasBy: boolean;
  hasDevice: boolean;
  pk: string[];
}

const q = (name: string) => `\`${name.replace(/`/g, "")}\``;

const loadMeta = async (): Promise<Record<string, Meta>> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.TABLE_NAME AS t, c.COLUMN_NAME AS c, c.COLUMN_KEY AS k
     FROM information_schema.COLUMNS c
     JOIN information_schema.TABLES t
       ON t.TABLE_SCHEMA = c.TABLE_SCHEMA AND t.TABLE_NAME = c.TABLE_NAME
     WHERE c.TABLE_SCHEMA = DATABASE() AND t.TABLE_TYPE = 'SYSTEM VERSIONED'
     ORDER BY c.TABLE_NAME, c.ORDINAL_POSITION`
  );
  const meta: Record<string, Meta> = {};
  for (const { c, k, t } of rows) {
    const m = (meta[t] ??= {
      cols: [],
      hasBy: false,
      hasDevice: false,
      pk: [],
    });
    if (c === "changed_by") m.hasBy = true;
    if (c === "changed_device") m.hasDevice = true;
    if (META_COLS.has(c)) continue;
    m.cols.push(c);
    if (k === "PRI") m.pk.push(c);
  }
  for (const [t, m] of Object.entries(meta)) if (!m.pk.length) delete meta[t];
  return meta;
};

const show = (v: unknown) =>
  v === null || v === undefined
    ? null
    : v instanceof Date
      ? v.toISOString()
      : typeof v === "object"
        ? JSON.stringify(v)
        : String(v);

// one version row (h_* now, p_* the version before it) → what changed
export const changesOf = (row: Record<string, unknown>, cols: string[]) =>
  cols
    .map((c) => ({
      after: show(row[`h_${c}`]),
      before: row._created ? null : show(row[`p_${c}`]),
      col: c,
    }))
    .filter((d) => (row._created ? d.after !== null : d.before !== d.after));

const history = async (
  req: NextApiRequest,
  res: NextApiResponse
): Promise<void> => {
  const meta = await loadMeta();

  if (req.method === "GET" && !req.query.table) {
    return res.status(200).json(Object.keys(meta));
  }

  if (req.method === "GET") {
    const table = String(req.query.table);
    const m = meta[table];
    if (!m) {
      return res.status(400).json({ statusCode: 400, message: "Bad table" });
    }
    const { from, key, person, to } = req.query as Record<string, string>;
    const T = q(table);
    const pkJoin = (a: string, b: string) =>
      m.pk.map((c) => `${a}.${q(c)} = ${b}.${q(c)}`).join(" AND ");
    const where: string[] = [];
    const params: unknown[] = [];
    if (from && !isNaN(Date.parse(from))) {
      where.push("h.ROW_START >= FROM_UNIXTIME(?)");
      params.push(Date.parse(from) / 1000);
    }
    if (to && !isNaN(Date.parse(to))) {
      where.push("h.ROW_START <= FROM_UNIXTIME(?)");
      params.push(Date.parse(to) / 1000);
    }
    if (person && m.hasBy) {
      where.push("(h.changed_by = ? OR v.playa_name LIKE ?)");
      params.push(Number(person) || 0, `%${person}%`);
    }
    if (key) {
      where.push(
        `CONCAT_WS(',', ${m.pk.map((c) => `h.${q(c)}`).join(", ")}) LIKE ?`
      );
      params.push(`%${key}%`);
    }
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${m.cols.map((c) => `h.${q(c)} AS ${q(`h_${c}`)}, p.${q(c)} AS ${q(`p_${c}`)}`).join(", ")},
         DATE_FORMAT(h.ROW_START, '%Y-%m-%d %H:%i:%s.%f') AS _at,
         UNIX_TIMESTAMP(h.ROW_START) AS _ts,
         p.ROW_START IS NULL AS _created,
         h.ROW_END < TIMESTAMP'2038-01-01 00:00:00' AND NOT EXISTS (
           SELECT 1 FROM ${T} FOR SYSTEM_TIME ALL s
           WHERE ${pkJoin("s", "h")} AND s.ROW_START = h.ROW_END
         ) AS _deleted,
         ${m.hasBy ? "h.changed_by" : "NULL"} AS _by,
         ${m.hasDevice ? "h.changed_device" : "NULL"} AS _device,
         v.playa_name AS _name
       FROM ${T} FOR SYSTEM_TIME ALL h
       LEFT JOIN ${T} FOR SYSTEM_TIME ALL p
         ON ${pkJoin("p", "h")} AND p.ROW_END = h.ROW_START
       LEFT JOIN op_volunteers v ON v.shiftboard_id = ${m.hasBy ? "h.changed_by" : "NULL"}
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY h.ROW_START DESC
       LIMIT 200`,
      params
    );
    return res.status(200).json(
      rows.map((r) => ({
        // at = the version's id for a revert; savedAt = when, for people
        at: r._at,
        by: actorLabel(r._by, r._name),
        changes: changesOf(r, m.cols),
        created: Boolean(r._created),
        deleted: Boolean(r._deleted),
        device: r._device,
        key: Object.fromEntries(m.pk.map((c) => [c, r[`h_${c}`]])),
        savedAt: new Date(Number(r._ts) * 1000).toISOString(),
      }))
    );
  }

  if (req.method === "POST") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    const m = meta[body?.table];
    const key = body?.key ?? {};
    // key values are the row's ids, numbers or text
    if (
      !m ||
      typeof body.table !== "string" ||
      typeof body.at !== "string" ||
      typeof key !== "object" ||
      m.pk.some((c) => !["number", "string"].includes(typeof key[c]))
    ) {
      return res.status(400).json({ statusCode: 400, message: "Bad revert" });
    }
    const T = q(body.table);
    const by = m.hasBy ? [`changed_by`] : [];
    const dev = m.hasDevice ? [`changed_device`] : [];
    // INSERT … SELECT copies the stored values exactly (dates, JSON) and
    // re-creates a deleted row; either way it is a new version stamped with
    // whoever reverted.
    try {
      const [result] = await pool.query<ResultSetHeader>(
        `INSERT INTO ${T} (${[...m.cols, ...by, ...dev].map(q).join(", ")})
         SELECT ${[...m.cols.map((c) => `h.${q(c)}`), ...(m.hasBy ? [actor()] : []), ...(m.hasDevice ? [actorDevice()] : [])].join(", ")}
         FROM ${T} FOR SYSTEM_TIME ALL h
         WHERE ${m.pk.map((c) => `h.${q(c)} = ?`).join(" AND ")}
           AND h.ROW_START = ?
         ON DUPLICATE KEY UPDATE ${[
           ...m.cols.filter((c) => !m.pk.includes(c)),
           ...by,
           ...dev,
         ]
           .map((c) => `${q(c)} = VALUES(${q(c)})`)
           .join(", ")}`,
        [...m.pk.map((c) => key[c]), body.at]
      );
      if (!result.affectedRows) {
        return res
          .status(404)
          .json({ statusCode: 404, message: "No such version" });
      }
    } catch (err) {
      // e.g. re-creating a row whose parent row is gone
      return res
        .status(409)
        .json({ statusCode: 409, message: (err as Error).message });
    }
    return res.status(200).json({ statusCode: 200, message: "Reverted" });
  }

  return res.status(405).json({ statusCode: 405, message: "GET or POST" });
};

export default withSuperAdmin(history);
