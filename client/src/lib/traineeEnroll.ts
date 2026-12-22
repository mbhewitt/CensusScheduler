import type { RowDataPacket } from "mysql2";

import { insertSignup } from "@/components/api/shiftAddRules";
import { actor, actorDevice } from "@/lib/actor";
import { pool } from "lib/database";

// #807: while someone holds at least one lead position that links to a trainee
// position, they are signed up for that training; when they hold none, they are
// taken off again. Counted per calendar year of the shifts, so each year's
// training is its own.

const PLAYA_NOW = "CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')";

const SIGNUPS = `op_volunteer_shifts AS vs
  JOIN op_shift_time_position AS stp
    ON stp.time_position_id = vs.time_position_id
  JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id`;

// the trainee position a signup links to, if any
const linkOf = async (timePositionId: number) => {
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT pt.enroll_position_id AS trainee, YEAR(st.start_time) AS year,
       st.start_time
     FROM op_shift_time_position AS stp
     JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id
     JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
     WHERE stp.time_position_id = ?`,
    [timePositionId]
  );
  return row?.trainee && row.year ? row : null;
};

// After a signup: returns the training slot it added, "none" when there is no
// training left to add, or null when nothing was needed.
export async function enrollTrainee(
  shiftboardId: number,
  leadTimePositionId: number
): Promise<number | "none" | null> {
  const link = await linkOf(leadTimePositionId);
  if (!link) return null;
  // already on it (or went to it), or deliberately taken off
  const [[has]] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM ${SIGNUPS}
     WHERE vs.shiftboard_id = ? AND stp.position_type_id = ?
       AND YEAR(st.start_time) = ? AND (NOT vs.remove_shift OR vs.excused)
     LIMIT 1`,
    [shiftboardId, link.trainee, link.year]
  );
  if (has) return null;
  // the latest choice before the lead shift if there is one
  const [[slot]] = await pool.query<RowDataPacket[]>(
    `SELECT stp.time_position_id
     FROM op_shift_time_position AS stp
     JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id
     WHERE stp.position_type_id = ? AND NOT stp.remove_time_position
       AND NOT st.remove_shift_time AND NOT st.canceled
       AND YEAR(st.start_time) = ? AND st.end_time > ${PLAYA_NOW}
     ORDER BY st.start_time > ?, st.start_time
     LIMIT 1`,
    [link.trainee, link.year, link.start_time]
  );
  if (!slot) return "none";
  await insertSignup(pool, shiftboardId, slot.time_position_id, false);
  return Number(slot.time_position_id);
}

// After a removal: takes them off the area's training if they hold no linked
// lead position any more. Returns the slots removed. A training already
// attended or over stays on the record.
export async function unenrollTrainee(
  shiftboardId: number,
  leadTimePositionId: number
): Promise<number[]> {
  const link = await linkOf(leadTimePositionId);
  if (!link) return [];
  const [[leads]] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM ${SIGNUPS}
     JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
     WHERE vs.shiftboard_id = ? AND NOT vs.remove_shift
       AND NOT stp.remove_time_position AND NOT st.remove_shift_time
       AND pt.enroll_position_id = ? AND YEAR(st.start_time) = ?
     LIMIT 1`,
    [shiftboardId, link.trainee, link.year]
  );
  if (leads) return [];
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT vs.time_position_id FROM ${SIGNUPS}
     WHERE vs.shiftboard_id = ? AND NOT vs.remove_shift AND NOT vs.checked_in
       AND stp.position_type_id = ? AND YEAR(st.start_time) = ?
       AND st.end_time > ${PLAYA_NOW}`,
    [shiftboardId, link.trainee, link.year]
  );
  const ids = rows.map((r) => Number(r.time_position_id));
  if (ids.length) {
    await pool.query(
      `UPDATE op_volunteer_shifts
       SET changed_by = ${actor()}, changed_device = ${actorDevice()},
         add_shift = false, remove_shift = true, removed_at = NOW()
       WHERE shiftboard_id = ? AND time_position_id IN (?)`,
      [shiftboardId, ids]
    );
  }
  return ids;
}

// Someone else (or an Admin) took this person off a training: remember it.
export async function excuseTraining(
  shiftboardId: number,
  timePositionId: number
) {
  await pool.query(
    `UPDATE op_volunteer_shifts AS vs
     JOIN op_shift_time_position AS stp
       ON stp.time_position_id = vs.time_position_id
     SET vs.changed_by = ${actor()}, vs.excused = true
     WHERE vs.shiftboard_id = ? AND vs.time_position_id = ?
       AND EXISTS (SELECT 1 FROM op_position_type AS pt
         WHERE pt.enroll_position_id = stp.position_type_id
           AND NOT pt.delete_position)`,
    [shiftboardId, timePositionId]
  );
}
