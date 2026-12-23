import { createHash } from "node:crypto";

import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type {
  IResChecklist,
  IResShiftChecklist,
} from "@/components/types/checklists";
import { actor, actorLabel } from "@/lib/actor";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import {
  checklistKey,
  DRIVER_KEY,
  type IChecklistSection,
  parseChecklist,
  SHIFT_CHECKLISTS,
  shiftChecklistSlug,
} from "@/lib/shiftChecklists";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

interface IList {
  key: string;
  label: string;
  sections: IChecklistSection[];
}

const itemKey = (list: string, text: string) =>
  createHash("sha1").update(`${list}\n${text}`).digest("hex");

const fail = (res: NextApiResponse, statusCode: number, message: string) =>
  res.status(statusCode).json({ statusCode, message });

const stamp = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: "America/Los_Angeles",
  });

// the lists this shift runs: its category's, plus the driver's when it has a
// driver. A published version wins over the built-in one.
const listsFor = async (category: string, hasDriver: boolean) => {
  const keys = [checklistKey(category), ...(hasDriver ? [DRIVER_KEY] : [])];
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT slug, html FROM op_content
     WHERE slug IN (?) AND valid_to IS NULL AND NOT is_draft`,
    [keys.map(shiftChecklistSlug)]
  );
  const published = new Map(rows.map((r) => [String(r.slug), String(r.html)]));
  return keys.flatMap((key): IList[] => {
    const html = published.get(shiftChecklistSlug(key));
    const builtIn = SHIFT_CHECKLISTS[key];
    const sections =
      html === undefined ? builtIn?.sections : parseChecklist(html);
    return sections?.length
      ? [{ key, label: builtIn?.label ?? category, sections }]
      : [];
  });
};

// #745: GET the shift's checklists and their ticks; PUT ticks or unticks one
// step. The shift's leads (and coordinators) see every list; whoever is on the
// shift as its driver sees and ticks the driver list.
const shiftChecklist = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "GET" && req.method !== "PUT")
    return fail(res, 405, "Method not allowed");
  const shiftTimesId = Number(req.query.timeId);
  if (!Number.isSafeInteger(shiftTimesId))
    return fail(res, 404, "Shift not found.");

  const [positions] = await pool.query<RowDataPacket[]>(
    `SELECT sn.shift_name_id, sc.shift_category,
       DATE_FORMAT(st.start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
       COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position,
       vs.shiftboard_id AS mine
     FROM op_shift_times AS st
     JOIN op_shift_name AS sn ON sn.shift_name_id = st.shift_name_id
     LEFT JOIN op_shift_category AS sc
       ON sc.shift_category_id = sn.shift_category_id
     JOIN op_shift_time_position AS stp
       ON stp.shift_times_id = st.shift_times_id AND NOT stp.remove_time_position
     JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
     LEFT JOIN op_volunteer_shifts AS vs
       ON vs.time_position_id = stp.time_position_id AND NOT vs.remove_shift
       AND vs.shiftboard_id = ?
     WHERE st.shift_times_id = ? AND NOT st.remove_shift_time`,
    [session.shiftboardId, shiftTimesId]
  );
  if (!positions.length) return fail(res, 404, "Shift not found.");
  const [shift] = positions;
  const isDriverPosition = (r: RowDataPacket) => /driver/i.test(r.position);

  const canUse = await can(session, "shift_checklist:use", {
    onPlaya: isOnPlayaRequest(req.cookies),
    shiftTimesId,
  });
  const isDriver = positions.some(
    (r) => r.mine !== null && isDriverPosition(r)
  );
  const lists =
    canUse || isDriver
      ? (
          await listsFor(
            shift.shift_category ?? "",
            positions.some(isDriverPosition)
          )
        ).filter((l) => canUse || l.key === DRIVER_KEY)
      : [];

  if (req.method === "PUT") {
    let body: { item?: unknown; list?: unknown; ticked?: unknown } = {};
    try {
      body = JSON.parse(req.body) ?? {};
    } catch {
      // fails validation below
    }
    const { item, list, ticked } = body;
    if (
      typeof item !== "string" ||
      typeof list !== "string" ||
      typeof ticked !== "boolean"
    )
      return fail(res, 400, "Need list, item and ticked.");
    if (!canUse && !(isDriver && list === DRIVER_KEY))
      return fail(res, 403, "Only the shift's leads tick this checklist.");
    const known = lists.some(
      (l) => l.key === list && l.sections.some((s) => s.items.includes(item))
    );
    if (!known)
      return fail(res, 409, "That step has changed. Reload the page.");
    // changed_by first: it reads the old ticked, so a repeat tick keeps the
    // name of whoever ticked it first
    await pool.query(
      `INSERT INTO op_checklist_tick
         (changed_by, shift_times_id, item_key, item_text, ticked)
       VALUES (${actor()}, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         changed_by = IF(ticked = VALUES(ticked), changed_by, VALUES(changed_by)),
         ticked = VALUES(ticked)`,
      [shiftTimesId, itemKey(list, item), item, ticked]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }

  if (!lists.length)
    return res.status(200).json({ lists: [], previous: null });

  const [ticks] = await pool.query<RowDataPacket[]>(
    `SELECT t.item_key, t.changed_by, UNIX_TIMESTAMP(t.ROW_START) AS ts,
       COALESCE(NULLIF(v.playa_name, ''), v.world_name) AS name
     FROM op_checklist_tick AS t
     LEFT JOIN op_volunteers AS v ON v.shiftboard_id = t.changed_by
     WHERE t.shift_times_id = ? AND t.ticked`,
    [shiftTimesId]
  );
  const done = new Map(ticks.map((t) => [String(t.item_key), t]));
  const resLists: IResChecklist[] = lists.map(({ key, label, sections }) => ({
    key,
    label,
    sections: sections.map(({ items, title }) => ({
      title,
      items: items.map((text) => {
        const tick = done.get(itemKey(key, text));
        return {
          at: tick ? stamp(Number(tick.ts)) : null,
          by: tick ? actorLabel(tick.changed_by, tick.name) : null,
          text,
          ticked: Boolean(tick),
        };
      }),
    })),
  }));

  // what the last lead of this shift type got through
  const [[last]] = await pool.query<RowDataPacket[]>(
    `SELECT st.shift_times_id,
       DATE_FORMAT(st.start_time, '%Y-%m-%d %H:%i:%s') AS start_time
     FROM op_shift_times AS st
     WHERE st.shift_name_id = ? AND NOT st.remove_shift_time
       AND st.start_time < ?
       AND EXISTS (SELECT 1 FROM op_checklist_tick AS t
                   WHERE t.shift_times_id = st.shift_times_id AND t.ticked)
     ORDER BY st.start_time DESC LIMIT 1`,
    [shift.shift_name_id, shift.start_time]
  );
  let previous: IResShiftChecklist["previous"] = null;
  if (last) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT item_key FROM op_checklist_tick
       WHERE shift_times_id = ? AND ticked`,
      [last.shift_times_id]
    );
    const was = new Set(rows.map((r) => String(r.item_key)));
    previous = {
      startTime: last.start_time,
      lists: lists.map(({ key, label, sections }) => {
        const items = sections.flatMap((s) => s.items);
        const missed = items.filter((i) => !was.has(itemKey(key, i)));
        return {
          done: items.length - missed.length,
          label,
          missed,
          total: items.length,
        };
      }),
    };
  }
  return res.status(200).json({ lists: resLists, previous });
};

export default withAuth(shiftChecklist);
