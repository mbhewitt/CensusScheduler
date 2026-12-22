import type { RowDataPacket } from "mysql2";

import type { IResNote } from "@/components/types/notes";
import { noteAuthors } from "@/lib/authorship";
import { pool } from "lib/database";

// Notes (#744 about a shift, #765 about a person), newest shift first. `where`
// filters op_notes (n) and op_shift_times (st); the caller has already checked
// permission.
export const selectNotes = async (
  where: string,
  params: unknown[]
): Promise<IResNote[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT n.note_id, n.shiftboard_id, n.shift_times_id, n.kind, n.note,
       sn.shift_name,
       DATE_FORMAT(st.start_time, '%Y-%m-%d %H:%i:%s') AS start_time
     FROM op_notes AS n
     JOIN op_shift_times AS st
       ON st.shift_times_id = n.shift_times_id AND NOT st.remove_shift_time
     JOIN op_shift_name AS sn ON sn.shift_name_id = st.shift_name_id
     WHERE ${where}
     ORDER BY st.start_time DESC, n.note_id DESC
     LIMIT 500`,
    params
  );
  const authors = await noteAuthors(rows.map((r) => Number(r.note_id)));
  return rows.map((r) => ({
    date: String(r.start_time).slice(0, 10),
    id: Number(r.note_id),
    kind: r.kind,
    note: r.note,
    shiftboardId: r.shiftboard_id === null ? null : Number(r.shiftboard_id),
    shiftTimesId: Number(r.shift_times_id),
    startTime: r.start_time,
    typeName: r.shift_name,
    written: authors.get(String(r.note_id)) ?? null,
  }));
};

// #765: notes about these people, for a viewer already allowed to read each
// one's reviews. Without a grant beyond this shift (`broad`), as with past
// reviews (R5): only notes written on this shift type, and none written on a
// shift where the person held a lead position. Accommodation, safety and
// do-not-assign notes are about the person, so they follow them to every
// shift type.
export const selectPersonNotes = (
  shiftboardIds: number[],
  { broad, shiftNameId }: { broad: boolean; shiftNameId: number }
) => {
  if (!shiftboardIds.length) return Promise.resolve([]);
  if (broad) return selectNotes("n.shiftboard_id IN (?)", [shiftboardIds]);
  return selectNotes(
    `n.shiftboard_id IN (?)
     AND (st.shift_name_id = ?
       OR n.kind IN ('accommodation', 'safety', 'do_not_assign'))
     AND NOT EXISTS (
       SELECT 1 FROM op_volunteer_shifts AS vs
       JOIN op_shift_time_position AS stp
         ON stp.time_position_id = vs.time_position_id
         AND stp.shift_times_id = n.shift_times_id
       JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
       WHERE vs.shiftboard_id = n.shiftboard_id AND pt.\`lead\`)`,
    [shiftboardIds, shiftNameId]
  );
};
