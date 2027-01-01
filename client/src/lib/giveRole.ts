import { sendFormInvites } from "@/lib/formInvites";
import { pool } from "lib/database";

// Give someone a role (again, if it was taken away before), then send the
// invites of any form that role opens up.
export const giveRole = async (
  shiftboardId: number,
  roleId: number,
  by: number
) => {
  const [upd] = await pool.query(
    `UPDATE op_volunteer_roles
    SET changed_by = ?, add_role = true, remove_role = false
    WHERE shiftboard_id = ? AND role_id = ?`,
    [by, shiftboardId, roleId]
  );
  if (!(upd as { affectedRows: number }).affectedRows)
    await pool.query(
      `INSERT INTO op_volunteer_roles
        (changed_by, add_role, remove_role, role_id, shiftboard_id)
      VALUES (?, true, false, ?, ?)`,
      [by, roleId, shiftboardId]
    );
  await sendFormInvites({ roleId, shiftboardId });
};
