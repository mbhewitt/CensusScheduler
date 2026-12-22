// Server-only: has this volunteer finished this course in an earlier year?
import type { RowDataPacket } from "mysql2";

import { slugToTrainingCode } from "@/lib/training";
import { pool } from "lib/database";

export const thisYear = () =>
  Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
    }).format(new Date())
  );

// The date the course's completion role was last recorded before this year, or
// null. op_volunteer_roles is system-versioned, so a role that was taken away
// and given back still shows its earlier year.
export const completedEarlierYear = async (
  shiftboardId: number,
  course: string
): Promise<null | string> => {
  const code = slugToTrainingCode(course);
  if (!code) return null;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(MAX(vr.row_start), '%Y-%m-%d') AS since
    FROM op_volunteer_roles FOR SYSTEM_TIME ALL AS vr
    JOIN op_trainings AS t ON t.role_id = vr.role_id
    WHERE t.code = ? AND t.delete_training = false
      AND vr.shiftboard_id = ? AND vr.remove_role = false
      AND vr.row_start < ?`,
    [code, shiftboardId, `${thisYear()}-01-01`]
  );
  return rows[0]?.since ?? null;
};
