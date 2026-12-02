// Server-only (#954): what a volunteer has done in a course = pages read
// plus quizzes passed (#817).
import type { RowDataPacket } from "mysql2";

import { pool } from "lib/database";

export const doneIds = async (shiftboardId: number, course: string) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT page_id AS id FROM op_training_progress
      WHERE shiftboard_id = ? AND course = ?
    UNION SELECT quiz_id FROM op_training_quiz_pass
      WHERE shiftboard_id = ? AND course = ?`,
    [shiftboardId, course, shiftboardId, course]
  );
  return new Set(rows.map((r) => Number(r.id)));
};
