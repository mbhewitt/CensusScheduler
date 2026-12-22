import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// Fixed map, never user input, so the names are safe to interpolate.
const TABLES = {
  access: {
    cols: "l.method, l.path, l.status, l.ms, l.ip, l.user_agent",
    table: "op_access_log",
    text: "l.path",
  },
  telemetry: {
    cols: "l.kind, l.page, l.target, l.status, l.ms, l.message, l.user_agent",
    table: "op_telemetry",
    text: "CONCAT_WS(' ', l.kind, l.page, l.target, l.message)",
  },
};

// GET /api/logs?kind=access|telemetry&from&to&person&device&q&limit&offset&upto (roadmap item 9,
// Mew 2026-11-29: SuperAdmins read the logs). from/to are ISO times; person
// is a shiftboard id or part of a playa name. Newest matching rows first, 500
// at most. UX-44: the page reads them 50 at a time; upto = the newest row id it
// showed, so requests logged while paging do not shift the later pages.
const logs = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(405).json({ statusCode: 405, message: "GET only" });
  }
  const { device, from, kind, limit, offset, person, q, to, upto } =
    req.query as Record<string, string | undefined>;
  const t = TABLES[kind as keyof typeof TABLES];
  if (!t) {
    return res.status(400).json({ statusCode: 400, message: "Bad kind" });
  }
  const where: string[] = [];
  const params: unknown[] = [];
  const utc = (v: string) =>
    new Date(v).toISOString().slice(0, 23).replace("T", " ");
  if (from && !isNaN(Date.parse(from))) {
    where.push("l.at >= ?");
    params.push(utc(from));
  }
  if (to && !isNaN(Date.parse(to))) {
    where.push("l.at <= ?");
    params.push(utc(to));
  }
  if (person) {
    where.push("(l.shiftboard_id = ? OR v.playa_name LIKE ?)");
    params.push(Number(person) || 0, `%${person}%`);
  }
  if (device) {
    where.push("l.device LIKE ?");
    params.push(`${device}%`);
  }
  if (Number(upto) > 0) {
    where.push("l.id <= ?");
    params.push(Number(upto));
  }
  if (q) {
    where.push(`${t.text} LIKE ?`);
    params.push(`%${q}%`);
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT l.id, DATE_FORMAT(l.at, '%Y-%m-%dT%H:%i:%s.%fZ') AS at, ${t.cols},
       l.shiftboard_id AS shiftboardId, l.device, v.playa_name AS playaName
     FROM ${t.table} l
     LEFT JOIN op_volunteers v ON v.shiftboard_id = l.shiftboard_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY l.at DESC, l.id DESC
     LIMIT ? OFFSET ?`,
    [
      ...params,
      Math.min(Math.max(Math.trunc(Number(limit)) || 500, 1), 500),
      Math.max(Math.trunc(Number(offset)) || 0, 0),
    ]
  );
  return res.status(200).json(rows);
};

export default withSuperAdmin(logs);
