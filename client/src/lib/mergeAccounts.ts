import type { PoolConnection, RowDataPacket } from "mysql2/promise";

import { actor } from "@/lib/actor";
import { IDS_OF_SQL } from "@/lib/aliases";
import type { IResMergeAccount } from "@/components/types/mergeAccounts";
import { pool } from "lib/database";

// What an id holds, for the admin to compare before linking. Null when nothing
// anywhere knows it.
export const describeAccount = async (
  id: number
): Promise<IResMergeAccount | null> => {
  const [[account]] = await pool.query<RowDataPacket[]>(
    `SELECT playa_name, world_name, email, okta_id, delete_volunteer
     FROM op_volunteers WHERE shiftboard_id = ?`,
    [id]
  );
  const [[counts]] = await pool.query<RowDataPacket[]>(
    `SELECT
       (SELECT COUNT(*) FROM op_volunteer_shifts
         WHERE shiftboard_id = ? AND remove_shift = false) AS shifts,
       (SELECT COUNT(*) FROM op_shift_history
         WHERE shiftboard_id IN ${IDS_OF_SQL}) AS history,
       (SELECT COUNT(*) FROM op_saps WHERE shiftboard_id = ?) AS saps,
       (SELECT MAX(playa_name) FROM op_shift_history
         WHERE shiftboard_id IN ${IDS_OF_SQL}) AS historyName`,
    [id, id, id, id, id, id]
  );
  if (!account && !Number(counts.history)) return null;
  const [roles] = await pool.query<RowDataPacket[]>(
    `SELECT r.role FROM op_volunteer_roles AS vr
     JOIN op_roles AS r ON r.role_id = vr.role_id AND r.delete_role = false
     WHERE vr.shiftboard_id = ? AND vr.remove_role = false ORDER BY r.role`,
    [id]
  );
  return {
    email: account?.email ?? "",
    hasAccount: Boolean(account) && !account.delete_volunteer,
    historyShifts: Number(counts.history),
    playaName: account?.playa_name ?? counts.historyName ?? "",
    roles: roles.map((r) => r.role),
    saps: Number(counts.saps),
    shiftboardId: id,
    shifts: Number(counts.shifts),
    signsInWithOkta: Boolean(account?.okta_id),
    worldName: account?.world_name ?? "",
  };
};

// Tables where one row per person (and key) is enough: move what doesn't
// collide with a row the primary already has.
const MOVE = [
  "op_form_responses",
  "op_form_decisions",
  "op_photos",
  "op_lead_prefs",
  "op_lead_assignments",
  "op_saps",
];
const MOVE_UNVERSIONED = ["op_game_progress", "op_training_quiz_pass"];

// Make `secondary` the same person as `primary`. Caller validates both and owns
// the transaction.
export const mergeAccounts = async (
  conn: PoolConnection,
  primary: number,
  secondary: number
) => {
  const by = actor();
  const both = [secondary, primary];

  // shifts: the primary's dropped signup gives way to the secondary's live one;
  // two live signups for a slot become one; the rest move over
  await conn.query(
    `UPDATE op_volunteer_shifts AS p JOIN op_volunteer_shifts AS s
       ON s.shiftboard_id = ? AND s.time_position_id = p.time_position_id
       AND s.remove_shift = false
     SET p.changed_by = ${by}, p.remove_shift = false, p.add_shift = s.add_shift,
       p.checked_in = s.checked_in, p.rating = s.rating, p.notes = s.notes,
       p.signed_up_at = s.signed_up_at
     WHERE p.shiftboard_id = ? AND p.remove_shift = true`,
    both
  );
  await conn.query(
    `UPDATE op_volunteer_shifts AS p JOIN op_volunteer_shifts AS s
       ON s.shiftboard_id = ? AND s.time_position_id = p.time_position_id
       AND s.remove_shift = false
     SET p.changed_by = ${by}, p.checked_in = GREATEST(p.checked_in, s.checked_in),
       p.rating = COALESCE(p.rating, s.rating),
       p.notes = COALESCE(p.notes, s.notes)
     WHERE p.shiftboard_id = ?`,
    both
  );
  await conn.query(
    `UPDATE IGNORE op_volunteer_shifts SET changed_by = ${by}, shiftboard_id = ?
     WHERE shiftboard_id = ?`,
    [primary, secondary]
  );
  await conn.query(
    `UPDATE op_volunteer_shifts SET changed_by = ${by}, remove_shift = true
     WHERE shiftboard_id = ?`,
    [secondary]
  );

  // roles: the union of what the two held
  await conn.query(
    `UPDATE op_volunteer_roles AS p JOIN op_volunteer_roles AS s
       ON s.shiftboard_id = ? AND s.role_id = p.role_id AND s.remove_role = false
     SET p.changed_by = ${by}, p.remove_role = false, p.add_role = true
     WHERE p.shiftboard_id = ?`,
    both
  );
  await conn.query(
    `UPDATE IGNORE op_volunteer_roles SET changed_by = ${by}, shiftboard_id = ?
     WHERE shiftboard_id = ?`,
    [primary, secondary]
  );
  await conn.query(
    `UPDATE op_volunteer_roles SET changed_by = ${by}, remove_role = true
     WHERE shiftboard_id = ?`,
    [secondary]
  );

  for (const table of MOVE) {
    await conn.query(
      `UPDATE IGNORE ${table} SET changed_by = ${by}, shiftboard_id = ?
       WHERE shiftboard_id = ?`,
      [primary, secondary]
    );
  }
  for (const table of MOVE_UNVERSIONED) {
    await conn.query(
      `UPDATE IGNORE ${table} SET shiftboard_id = ? WHERE shiftboard_id = ?`,
      [primary, secondary]
    );
  }
  await conn.query(
    `UPDATE op_sap_offbook SET changed_by = ${by}, linked_shiftboard_id = ?
     WHERE linked_shiftboard_id = ?`,
    [primary, secondary]
  );

  // the account itself: core crew and the Okta login follow the person, and
  // the secondary id stays taken as a deleted row so nothing re-creates it
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT shiftboard_id, okta_id, core_crew FROM op_volunteers
     WHERE shiftboard_id IN (?, ?) FOR UPDATE`,
    both
  );
  const from = rows.find((r) => Number(r.shiftboard_id) === secondary);
  const to = rows.find((r) => Number(r.shiftboard_id) === primary);
  if (from) {
    await conn.query(
      `UPDATE op_volunteers SET changed_by = ${by}, delete_volunteer = true,
         okta_id = IF(? , NULL, okta_id) WHERE shiftboard_id = ?`,
      [Boolean(from.okta_id && !to?.okta_id), secondary]
    );
    await conn.query(
      `UPDATE op_volunteers SET changed_by = ${by},
         core_crew = GREATEST(core_crew, ?), okta_id = COALESCE(okta_id, ?)
       WHERE shiftboard_id = ?`,
      [from.core_crew, from.okta_id, primary]
    );
  } else {
    await conn.query(
      `INSERT INTO op_volunteers
         (changed_by, shiftboard_id, playa_name, world_name, delete_volunteer)
       VALUES (${by}, ?, '', '', true)`,
      [secondary]
    );
  }

  // ids already linked to the secondary now belong to the primary
  await conn.query(
    `UPDATE op_volunteer_aliases SET changed_by = ${by}, primary_shiftboard_id = ?
     WHERE primary_shiftboard_id = ?`,
    [primary, secondary]
  );
  await conn.query(
    `INSERT INTO op_volunteer_aliases
       (changed_by, secondary_shiftboard_id, primary_shiftboard_id)
     VALUES (${by}, ?, ?)`,
    [secondary, primary]
  );
};
