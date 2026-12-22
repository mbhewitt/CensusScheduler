import type { RowDataPacket } from "mysql2";

import { pool } from "lib/database";

// SQL: an id and every id merged into it. Takes the id twice.
export const IDS_OF_SQL = `(SELECT ? UNION SELECT secondary_shiftboard_id
  FROM op_volunteer_aliases WHERE primary_shiftboard_id = ?)`;

// #435: the account an id has been merged into, or the id itself. A box
// without migration 271 has no merges.
export const resolveAlias = async (id: number): Promise<number> => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT primary_shiftboard_id FROM op_volunteer_aliases WHERE secondary_shiftboard_id = ?",
      [id]
    );
    return rows.length ? Number(rows[0].primary_shiftboard_id) : id;
  } catch {
    return id;
  }
};
