import type { RowDataPacket } from "mysql2";

import type { IResNote } from "@/components/types/notes";
import { noteAuthors } from "@/lib/authorship";
import { pool } from "lib/database";

// Notes about shifts (#744), newest shift first. `where` filters op_notes (n)
// and op_shift_times (st); the caller has already checked permission.
export const selectNotes = async (
  where: string,
  params: unknown[]
): Promise<IResNote[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT n.note_id, n.shift_times_id, n.kind, n.note, sn.shift_name,
       DATE_FORMAT(st.start_time, '%Y-%m-%d %H:%i:%s') AS start_time
     FROM op_notes AS n
     JOIN op_shift_times AS st
       ON st.shift_times_id = n.shift_times_id AND NOT st.remove_shift_time
     JOIN op_shift_name AS sn ON sn.shift_name_id = st.shift_name_id
     WHERE n.shiftboard_id IS NULL AND ${where}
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
    shiftTimesId: Number(r.shift_times_id),
    startTime: r.start_time,
    typeName: r.shift_name,
    written: authors.get(String(r.note_id)) ?? null,
  }));
};
