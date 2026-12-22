import type { RowDataPacket } from "mysql2";

import { pool } from "lib/database";

export const CATEGORY_IN_USE =
  "This category still has shift types. Move or delete them first.";

// #876: deleting it would orphan the live shift types under it
export const isCategoryInUse = async (categoryId: unknown) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_shift_name WHERE shift_category_id=? AND delete_shift=false LIMIT 1`,
    [categoryId]
  );
  return rows.length > 0;
};
