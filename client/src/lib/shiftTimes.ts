import type { RowDataPacket } from "mysql2";

import { generateId } from "@/utils/generateId";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

// Small shared pieces for the single-time shift calls
// (/api/shifts/types/[typeId]/times…), which Pumpkin uses instead of the
// whole-type form save.

export const isDate = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v));

export const isTime = (v: unknown): v is string =>
  typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export const isDupEntry = (err: unknown) =>
  (err as { code?: string })?.code === "ER_DUP_ENTRY";

// The op_dates row for a calendar date, created when missing: shift times need
// the FK, and off-season dates (meetings) usually have no row yet. datename is
// UNIQUE, so a new row is named after the date unless the caller names it.
export async function ensureDateId(date: string, name?: string) {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT date_id FROM op_dates WHERE date = ? AND delete_date = false LIMIT 1",
    [date]
  );
  if (rows[0]) return Number(rows[0].date_id);
  const dateId = await generateId(
    "SELECT date_id FROM op_dates WHERE date_id = ?"
  );
  await pool.query(
    `INSERT INTO op_dates (changed_by, create_date, delete_date, date_id, date, datename)
     VALUES (${actor()}, true, false, ?, ?, ?)`,
    [dateId, date, name || date]
  );
  return dateId;
}

// #1057 (6): the name of a deleted position this save would put on the type
// (a form or draft from before the delete), or undefined. Positions already on
// the type stay, so an old row can't block every later save.
export async function deletedPositionAdded(
  typeId: number,
  timeList: { positionList: { positionId: number }[] }[]
): Promise<string | undefined> {
  const ids = timeList.flatMap((t) => t.positionList.map((p) => p.positionId));
  if (!ids.length) return;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT position FROM op_position_type AS pt
     WHERE pt.delete_position = true AND pt.position_type_id IN (?)
     AND NOT EXISTS (
       SELECT 1 FROM op_shift_time_position AS stp
       JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id
       WHERE stp.position_type_id = pt.position_type_id
       AND stp.remove_time_position = false
       AND st.remove_shift_time = false AND st.shift_name_id = ?
     )
     LIMIT 1`,
    [ids, typeId]
  );
  return rows[0]?.position;
}
