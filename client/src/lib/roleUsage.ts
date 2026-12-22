import type { RowDataPacket } from "mysql2";

import { pool } from "lib/database";

// UX-36: what stops meaning anything if this role is deleted, one line per
// kind, for the delete dialog. Holders are listed by the dialog itself.
export const roleUsage = async (roleId: number): Promise<string[]> => {
  const names = async (sql: string, params: (number | string)[] = [roleId]) => {
    const [rows] = await pool.query<RowDataPacket[]>(sql, params);
    return rows.map((r) => String(r.name)).join(", ");
  };
  const lines: [string, Promise<string>][] = [
    [
      "Permissions it grants",
      names(
        `SELECT DISTINCT permission AS name FROM op_permission_grant
        WHERE grantee_type = 'role' AND grantee_id = ? ORDER BY name`
      ),
    ],
    [
      "Positions only this role can sign up for",
      names(
        `SELECT position AS name FROM op_position_type
        WHERE role_id = ? AND delete_position = false ORDER BY name`
      ),
    ],
    [
      "Positions hidden from this role",
      names(
        `SELECT position AS name FROM op_position_type
        WHERE hidden_role_id = ? AND delete_position = false ORDER BY name`
      ),
    ],
    [
      "Shift types hidden from this role",
      names(
        `SELECT shift_name AS name FROM op_shift_name
        WHERE hidden_role_id = ? AND delete_shift = false ORDER BY name`
      ),
    ],
    [
      "Trainings that give this role",
      names(
        `SELECT training_name AS name FROM op_trainings
        WHERE role_id = ? AND delete_training = false ORDER BY name`
      ),
    ],
    [
      "Forms",
      names(
        `SELECT CONCAT(title, ' (', year, ')') AS name FROM op_forms
        WHERE JSON_CONTAINS(COALESCE(invite_role_ids, '[]'), ?)
          OR JSON_CONTAINS(COALESCE(hidden_role_ids, '[]'), ?)
          OR JSON_CONTAINS(COALESCE(results_role_ids, '[]'), ?)
          OR JSON_CONTAINS(
            COALESCE(JSON_EXTRACT(decisions, '$[*].options[*].roleId'), '[]'),
            ?)
        ORDER BY year DESC, title`,
        Array(4).fill(String(roleId))
      ),
    ],
  ];
  const found = await Promise.all(
    lines.map(async ([label, list]) => [label, await list] as const)
  );
  return found
    .filter(([, list]) => list)
    .map(([label, list]) => `${label}: ${list}`);
};
