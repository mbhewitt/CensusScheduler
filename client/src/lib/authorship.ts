import type { RowDataPacket } from "mysql2";

import type { IAuthored } from "@/components/types";
import { actorLabel, SYSTEM_ACTORS } from "@/lib/actor";
import { pool } from "lib/database";

// #766: who wrote a review or note, and when. Both come from the row history
// (#620; Mew 11/27: data changes come from history, no created_by columns).
// Callers must already have checked the viewer may read the text itself.

// event times are Black Rock City times
export const pacificStamp = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toLocaleString("en-US", {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    timeZone: "America/Los_Angeles",
    year: "numeric",
  });

export const authored = (
  changedBy: null | number,
  name: null | string,
  unixSeconds: number
): IAuthored | null =>
  // NULL (written before history named anyone) or the job that re-keys account
  // ids: not who wrote it, so claim nothing
  changedBy === null || changedBy === SYSTEM_ACTORS["reconcile-id"]
    ? null
    : { at: pacificStamp(unixSeconds), by: actorLabel(changedBy, name) };

// A row gets a new version on any write (check-in too), so the author of the
// current text is whoever made the newest version in which `values` changed.
// `source` yields every version of the row with its keys as k_0, k_1, …
const lastWrites = async (
  source: string,
  keys: number,
  values: string[],
  params: unknown[]
) => {
  const k = Array.from({ length: keys }, (_, i) => `k_${i}`);
  const before = `OVER (PARTITION BY ${k.join(", ")} ORDER BY since)`;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT h.*, COALESCE(NULLIF(v.playa_name, ''), v.world_name) AS author
     FROM (
       SELECT versions.*, UNIX_TIMESTAMP(since) AS ts,
         NOT (${values.map((c) => `${c} <=> LAG(${c}) ${before}`).join(" AND ")}) AS changed
       FROM (${source}) AS versions
     ) AS h
     LEFT JOIN op_volunteers AS v ON v.shiftboard_id = h.changed_by
     WHERE h.changed
     ORDER BY h.since`,
    params
  );
  // ordered oldest first, so the newest change wins the key
  return new Map(
    rows.map((r) => [
      k.map((c) => Number(r[c])).join(":"),
      authored(r.changed_by, r.author, Number(r.ts)),
    ])
  );
};

// ids these people's signups had before /api/cron/reconcile-ids re-keyed them
// (walk-up accounts), so their reviews keep the person who wrote them
const formerIds = async (shiftboardIds: number[]) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT o.shiftboard_id AS was, n.shiftboard_id AS is_now
     FROM op_volunteer_shifts FOR SYSTEM_TIME ALL AS n
     JOIN op_volunteer_shifts FOR SYSTEM_TIME ALL AS o
       ON o.time_position_id = n.time_position_id AND o.ROW_END = n.ROW_START
       AND o.shiftboard_id <> n.shiftboard_id
     WHERE n.changed_by = ? AND n.shiftboard_id IN (?)`,
    [SYSTEM_ACTORS["reconcile-id"], shiftboardIds]
  );
  return rows.map((r) => [Number(r.was), Number(r.is_now)]);
};

// reviews (rating + notes) by "shiftboardId:timePositionId"
export const reviewAuthors = async (
  shiftboardIds: number[],
  timePositionIds: number[]
) => {
  if (!shiftboardIds.length || !timePositionIds.length)
    return new Map<string, IAuthored | null>();
  const former = await formerIds(shiftboardIds);
  const id = former.length
    ? `CASE shiftboard_id ${former.map(() => "WHEN ? THEN ?").join(" ")} ELSE shiftboard_id END`
    : "shiftboard_id";
  return lastWrites(
    `SELECT ${id} AS k_0, time_position_id AS k_1, notes, rating, changed_by,
       ROW_START AS since
     FROM op_volunteer_shifts FOR SYSTEM_TIME ALL
     WHERE shiftboard_id IN (?) AND time_position_id IN (?)`,
    2,
    ["notes", "rating"],
    [
      ...former.flat(),
      [...shiftboardIds, ...former.map(([was]) => was)],
      timePositionIds,
    ]
  );
};

// the admin note on a volunteer's account
export const volunteerNoteAuthor = async (shiftboardId: number) =>
  (
    await lastWrites(
      `SELECT shiftboard_id AS k_0, notes, changed_by, ROW_START AS since
       FROM op_volunteers FOR SYSTEM_TIME ALL
       WHERE shiftboard_id = ?`,
      1,
      ["notes"],
      [shiftboardId]
    )
  ).get(String(shiftboardId)) ?? null;

// notes are never edited (#744): the author made the row's first version
export const noteAuthors = async (noteIds: number[]) =>
  noteIds.length
    ? lastWrites(
        `SELECT note_id AS k_0, note, changed_by, ROW_START AS since
         FROM op_notes FOR SYSTEM_TIME ALL
         WHERE note_id IN (?)`,
        1,
        ["note"],
        [noteIds]
      )
    : new Map<string, IAuthored | null>();
