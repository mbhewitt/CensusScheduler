import { RowDataPacket } from "mysql2";

import { ROLE_EMAIL_UNSUBSCRIBED_ID } from "@/constants";
import { actor } from "@/lib/actor";
import { pool } from "lib/database";

// The EmailUnsubscribed role on op_volunteer_roles, which the mail layer
// (lib/mail/queue.ts) checks at enqueue time.
export async function setEmailUnsubscribed(
  shiftboardId: number,
  unsubscribed: boolean
) {
  const values = [
    unsubscribed,
    !unsubscribed,
    ROLE_EMAIL_UNSUBSCRIBED_ID,
    shiftboardId,
  ];
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_volunteer_roles WHERE role_id=? AND shiftboard_id=?`,
    [ROLE_EMAIL_UNSUBSCRIBED_ID, shiftboardId]
  );
  await pool.query(
    rows.length
      ? `UPDATE op_volunteer_roles
         SET changed_by = ${actor()}, add_role=?, remove_role=?
         WHERE role_id=? AND shiftboard_id=?`
      : `INSERT INTO op_volunteer_roles
         (changed_by, add_role, remove_role, role_id, shiftboard_id)
         VALUES (${actor()}, ?, ?, ?, ?)`,
    values
  );
}
