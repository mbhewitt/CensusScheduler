// #604, the side with no change to credit: which shifts ahead are the least
// full right now. Shown on the Shifts page.
import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import { hiddenFilterSql } from "@/lib/exclusions";
import { EMBARGOED_UNTIL_SQL, PUBLISH_CLOSED_SQL } from "@/lib/shiftRelease";
import { pool } from "lib/database";

export interface INeededShift {
  date: string;
  endTime: string;
  filled: number;
  id: number;
  name: string;
  startTime: string;
  total: number;
}

// Only shifts this viewer can see and sign up for: released, not hidden, not
// canceled, on playa, not a training. A position filled past its slots does not
// cover for an empty one.
export const mostNeeded = async (
  viewerId: number | undefined,
  limit = 5
): Promise<INeededShift[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT st.shift_times_id AS id, sn.shift_name, d.date, st.start_time,
       st.end_time, SUM(stp.slots) AS total,
       SUM(LEAST(COALESCE(f.n, 0), stp.slots)) AS filled
     FROM op_shift_times AS st
     JOIN op_shift_name AS sn ON sn.shift_name_id = st.shift_name_id
       AND sn.delete_shift = false AND sn.off_playa = false
     LEFT JOIN op_shift_category AS sc
       ON sc.shift_category_id = sn.shift_category_id AND sc.delete_category = false
     JOIN op_dates AS d ON d.date_id = st.start_date_id
       AND d.date >= DATE(${NOW_PT})
     JOIN op_shift_time_position AS stp ON stp.shift_times_id = st.shift_times_id
       AND stp.remove_time_position = false
     LEFT JOIN (SELECT time_position_id, COUNT(*) AS n FROM op_volunteer_shifts
       WHERE remove_shift = false GROUP BY time_position_id) AS f
       ON f.time_position_id = stp.time_position_id
     WHERE st.remove_shift_time = false AND st.canceled = false
       AND COALESCE(sc.department, '') <> 'Training'
       AND ${EMBARGOED_UNTIL_SQL} IS NULL AND NOT ${PUBLISH_CLOSED_SQL}
       ${hiddenFilterSql(viewerId)}
     GROUP BY st.shift_times_id
     HAVING filled < total
     ORDER BY SUM(LEAST(COALESCE(f.n, 0), stp.slots)) / SUM(stp.slots),
       d.date, st.start_time
     LIMIT ?`,
    [limit]
  );
  return rows.map((r) => ({
    date: r.date,
    endTime: r.end_time,
    filled: Number(r.filled),
    id: r.id,
    name: r.shift_name,
    startTime: r.start_time,
    total: Number(r.total),
  }));
};
