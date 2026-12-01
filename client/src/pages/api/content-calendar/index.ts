import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { ROLE_CONTENT_EDITOR_ID, ROLE_FORM_EDITOR_ID } from "@/constants";
import { actor } from "@/lib/actor";
import { isContentEditor, isFormEditor } from "@/lib/authz";
import {
  CALENDAR_STATUSES,
  hiddenChecklistItems,
  listEntries,
  nextYearDate,
} from "@/lib/contentCalendar";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #850 content calendar. GET ?hidden=1 (anyone signed in): checklist items
// held back until release (#469). Everything else: ContentEditors,
// FormEditors and Admins (the people who edit yearly text).
//   GET ?year=2027             entries + who can own them
//   POST {entry}               add       POST {rollover: 2027} copy to 2028
//   PATCH ?id= {entry fields}  change    DELETE ?id=
const FIELDS = {
  checklistItem: "checklist_item",
  link: "link",
  notes: "notes",
  ownerId: "owner_id",
  releaseAt: "release_at",
  status: "status",
  title: "title",
  updateBy: "update_by",
  year: "year",
} as const;
type Field = keyof typeof FIELDS;

const valid = (f: Field, v: unknown): boolean => {
  if (v === null) return f !== "title" && f !== "status" && f !== "year";
  switch (f) {
    case "title":
      return typeof v === "string" && v.trim().length > 0 && v.length <= 200;
    case "link":
      return typeof v === "string" && /^\/[^\s]{0,299}$/.test(v);
    case "checklistItem":
      return typeof v === "string" && /^[a-z0-9-]{1,64}$/.test(v);
    case "notes":
      return typeof v === "string" && v.length <= 5000;
    case "ownerId":
      return Number.isInteger(v) && (v as number) > 0;
    case "updateBy":
      return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v);
    case "releaseAt":
      return typeof v === "string" && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(v);
    case "status":
      return (CALENDAR_STATUSES as readonly unknown[]).includes(v);
    case "year":
      return (
        Number.isInteger(v) && (v as number) >= 2020 && (v as number) <= 2100
      );
  }
};
// only known, valid fields; null clears
const pick = (body: Record<string, unknown>) => {
  const out: [string, unknown][] = [];
  for (const [k, v] of Object.entries(body)) {
    if (!(k in FIELDS)) continue;
    if (!valid(k as Field, v)) return null;
    out.push([FIELDS[k as Field], v]);
  }
  return out;
};

const contentCalendar = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method === "GET" && req.query.hidden)
    return res.status(200).json(await hiddenChecklistItems());
  const me = session.shiftboardId;
  if (!(await isContentEditor(me)) && !(await isFormEditor(me)))
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });

  let body: Record<string, unknown> = {};
  try {
    body = req.body ? JSON.parse(req.body) : {};
  } catch {
    return res.status(400).json({ statusCode: 400, message: "Bad JSON" });
  }
  const id = Number(req.query.id);

  switch (req.method) {
    case "GET": {
      const year = Number(req.query.year) || new Date().getFullYear() + 1;
      const [people] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT v.shiftboard_id,
           COALESCE(NULLIF(v.playa_name, ''), v.world_name) AS name
         FROM op_volunteer_roles r
         JOIN op_volunteers v ON v.shiftboard_id = r.shiftboard_id
           AND v.delete_volunteer = false
         WHERE r.role_id IN (1, ?, ?) AND NOT r.remove_role
         ORDER BY name`,
        [ROLE_CONTENT_EDITOR_ID, ROLE_FORM_EDITOR_ID]
      );
      return res.status(200).json({
        entries: await listEntries(year),
        people: people.map((p) => ({
          name: p.name,
          shiftboardId: Number(p.shiftboard_id),
        })),
        year,
      });
    }
    case "POST": {
      if (body.rollover !== undefined) {
        const from = Number(body.rollover);
        if (!valid("year", from))
          return res.status(400).json({ statusCode: 400, message: "Bad year" });
        // skip titles the next year already has, so a second click adds none
        const [src] = await pool.query<RowDataPacket[]>(
          `SELECT c.* , DATE_FORMAT(c.update_by, '%Y-%m-%d') AS ub,
             DATE_FORMAT(c.release_at, '%Y-%m-%d %H:%i') AS ra
           FROM op_content_calendar c
           WHERE c.year = ? AND c.title NOT IN
             (SELECT title FROM op_content_calendar WHERE year = ?)`,
          [from, from + 1]
        );
        for (const r of src)
          await pool.query(
            `INSERT INTO op_content_calendar (year, title, link, checklist_item,
               owner_id, update_by, release_at, notes, changed_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ${actor()})`,
            [
              from + 1,
              r.title,
              r.link,
              r.checklist_item,
              r.owner_id,
              nextYearDate(r.ub),
              nextYearDate(r.ra),
              r.notes,
            ]
          );
        return res.status(201).json({ copied: src.length });
      }
      const fields = pick(body);
      if (!fields || !body.title || !body.year)
        return res.status(400).json({ statusCode: 400, message: "Bad fields" });
      const [ins] = await pool.query(
        `INSERT INTO op_content_calendar (${fields.map(([c]) => c).join(", ")}, changed_by)
         VALUES (${fields.map(() => "?").join(", ")}, ${actor()})`,
        fields.map(([, v]) => v)
      );
      return res
        .status(201)
        .json({ entryId: (ins as { insertId: number }).insertId });
    }
    case "PATCH": {
      const fields = pick(body);
      if (!Number.isInteger(id) || !fields?.length)
        return res.status(400).json({ statusCode: 400, message: "Bad fields" });
      const [upd] = await pool.query(
        `UPDATE op_content_calendar
         SET ${fields.map(([c]) => `${c} = ?`).join(", ")}, changed_by = ${actor()}
         WHERE entry_id = ?`,
        [...fields.map(([, v]) => v), id]
      );
      return (upd as { affectedRows: number }).affectedRows
        ? res.status(200).json({ ok: true })
        : res.status(404).json({ statusCode: 404, message: "Not found" });
    }
    case "DELETE": {
      if (!Number.isInteger(id))
        return res.status(400).json({ statusCode: 400, message: "Bad id" });
      // stamp who, then delete: the history keeps the row (#878)
      await pool.query(
        `UPDATE op_content_calendar SET changed_by = ${actor()} WHERE entry_id = ?`,
        [id]
      );
      await pool.query("DELETE FROM op_content_calendar WHERE entry_id = ?", [
        id,
      ]);
      return res.status(200).json({ ok: true });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

export default withAuth(contentCalendar);
