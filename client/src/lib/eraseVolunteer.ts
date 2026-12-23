// #209: erase a volunteer's account. Personal data is deleted from the current
// tables and from their change history (#620). Signups for shifts that have
// ended stay, under a new id with no name, so the counts survive. One
// transaction: all of it or none. There is no undo.
//
// Needs MariaDB 10.11+ (system_versioning_insert_history) and the DELETE
// HISTORY privilege; without either it fails before anything is changed.
// Outside the app (Shiftboard, Google Groups, sheets, Discord) is not touched.

import type { PoolConnection, RowDataPacket } from "mysql2/promise";

import { CONTACT_RECIPIENTS } from "@/constants";
import { SYSTEM_ACTORS } from "@/lib/actor";
import { emailText } from "@/lib/emailTemplates";
import { generateNewUserShiftboardId } from "@/lib/newUserId";
import { deletePhotoFile } from "@/lib/photos";
import { enqueueEmail } from "lib/mail";
import { pool } from "lib/database";

export const ERASED_NAME = "Deleted account";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";
// what stays is stamped as the job: never the id being erased, even when the
// person did it themselves
const BY = SYSTEM_ACTORS["account-erasure"];
// shift times are playa-local
const NOW_PACIFIC = "CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')";

export class EraseRefused extends Error {}

// Remove the matching rows from a system-versioned table's history. MariaDB
// can only drop a whole table's history, so: keep the rest aside, drop it all,
// put the rest back (all inside the transaction). The share lock makes other
// writers wait; MariaDB refuses FOR UPDATE in a CREATE ... SELECT.
// ponytail: locks the table until commit and rewrites its whole history; fine
// at thousands of rows, revisit if history grows into the millions
const scrubHistory = async (
  conn: PoolConnection,
  table: string,
  where: string,
  params: unknown[]
) => {
  const [columns] = await conn.query<RowDataPacket[]>(
    `SELECT column_name AS name FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ?
       AND COALESCE(generation_expression, '') = ''
     ORDER BY ordinal_position`,
    [table]
  );
  const list = columns.map((c) => `\`${c.name}\``).join(", ");
  await conn.query(
    `CREATE TEMPORARY TABLE erase_keep AS
     SELECT ${list}, ROW_START AS kept_start, ROW_END AS kept_end
     FROM \`${table}\` FOR SYSTEM_TIME ALL
     WHERE ROW_END < NOW(6) AND NOT COALESCE((${where}), FALSE)
     LOCK IN SHARE MODE`,
    params
  );
  await conn.query(`DELETE HISTORY FROM \`${table}\``);
  await conn.query(
    `INSERT INTO \`${table}\` (${list}, ROW_START, ROW_END)
     SELECT ${list}, kept_start, kept_end FROM erase_keep`
  );
  await conn.query("DROP TEMPORARY TABLE erase_keep");
};

// Delete rows and every version of them. No changed_by stamp first: there is
// no version left to carry it.
const purge = async (
  conn: PoolConnection,
  table: string,
  where: string,
  params: unknown[]
) => {
  await conn.query(`DELETE FROM \`${table}\` WHERE ${where}`, params);
  await scrubHistory(conn, table, where, params);
};

const hasTable = async (conn: PoolConnection, table: string) => {
  const [rows] = await conn.query<RowDataPacket[]>(
    `SELECT 1 FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_name = ?`,
    [table]
  );
  return rows.length > 0;
};

export const eraseVolunteer = async (shiftboardId: number) => {
  const newId = await generateNewUserShiftboardId();
  const conn = await pool.getConnection();
  let photoFiles: string[] = [];
  let criticalGaps: RowDataPacket[] = [];
  try {
    // UTC so history timestamps survive the round trip (no DST gaps)
    // Snapshot isolation off: with it on (MariaDB 11.6+), a row somebody else
    // changes while this runs fails the whole erase. The locks still hold.
    await conn.query(
      "SET SESSION time_zone = '+00:00', system_versioning_insert_history = ON, foreign_key_checks = OFF /*M!101108 , innodb_snapshot_isolation = OFF */"
    );
    // one erase at a time: two would deadlock over the history tables
    await conn.query("SELECT GET_LOCK('census-erase', 30)");
    await conn.beginTransaction();

    const [[volunteer]] = await conn.query<RowDataPacket[]>(
      `SELECT email FROM op_volunteers
       WHERE shiftboard_id = ? AND erased_at IS NULL FOR UPDATE`,
      [shiftboardId]
    );
    if (!volunteer) throw new EraseRefused("There is no such account.");
    const [admin] = await conn.query<RowDataPacket[]>(
      `SELECT 1 FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND role_id = 1 AND NOT remove_role`,
      [shiftboardId]
    );
    if (admin.length)
      throw new EraseRefused(
        "An Admin's account can't be deleted. Remove the Admin role first."
      );
    // Rows keyed by address go too, unless another account uses the address:
    // then they are that person's as well. An empty string matches nothing.
    const [shared] = await conn.query<RowDataPacket[]>(
      "SELECT 1 FROM op_volunteers WHERE email = ? AND shiftboard_id <> ?",
      [volunteer.email, shiftboardId]
    );
    const email = shared.length ? "" : String(volunteer.email ?? "").trim();

    [criticalGaps] = await conn.query<RowDataPacket[]>(
      `SELECT pt.position, d.datename, d.date, st.start_time_text,
         st.shift_times_id
       FROM op_volunteer_shifts AS vs
       JOIN op_shift_time_position AS stp
         ON stp.time_position_id = vs.time_position_id
       JOIN op_position_type AS pt
         ON pt.position_type_id = stp.position_type_id
       JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id
       LEFT JOIN op_dates AS d ON d.date_id = st.start_date_id
       WHERE vs.shiftboard_id = ? AND NOT vs.remove_shift AND pt.critical
         AND NOT st.canceled AND st.end_time > ${NOW_PACIFIC}`,
      [shiftboardId]
    );

    // a stand-in that holds the finished shifts; out of every people list
    await conn.query(
      `INSERT INTO op_volunteers (changed_by, shiftboard_id, playa_name,
         world_name, delete_volunteer, erased_at)
       VALUES (${BY}, ?, ?, '', true, NOW())`,
      [newId, ERASED_NAME]
    );

    // signups not yet over are dropped (the slots open up); the rest move
    await conn.query(
      `DELETE vs FROM op_volunteer_shifts AS vs
       JOIN op_shift_time_position AS stp
         ON stp.time_position_id = vs.time_position_id
       JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id
       WHERE vs.shiftboard_id = ?
         AND (vs.remove_shift OR st.end_time > ${NOW_PACIFIC})`,
      [shiftboardId]
    );
    await conn.query(
      `UPDATE op_volunteer_shifts
       SET changed_by = ${BY}, changed_device = NULL, shiftboard_shift_id = 0,
         shiftboard_id = ?, notes = NULL, rating = NULL
       WHERE shiftboard_id = ?`,
      [newId, shiftboardId]
    );
    await conn.query(
      `UPDATE IGNORE op_shift_history
       SET shiftboard_id = ?, playa_name = ?, world_name = NULL,
         name_is_current = false, review_notes = NULL, details = NULL,
         raw_score = NULL, score_scale = NULL, score = NULL,
         linked_from_id = NULL
       WHERE shiftboard_id = ? OR linked_from_id = ?`,
      [newId, ERASED_NAME, shiftboardId, shiftboardId]
    );
    // a row the stand-in already has (same signup twice) is a duplicate
    await conn.query(
      "DELETE FROM op_shift_history WHERE shiftboard_id = ? OR linked_from_id = ?",
      [shiftboardId, shiftboardId]
    );
    // Shiftboard mirrors (not on every box)
    if (await hasTable(conn, "sb_shifts"))
      await conn.query(
        "UPDATE sb_shifts SET shiftboard_id = ?, email = NULL WHERE shiftboard_id = ?",
        [newId, shiftboardId]
      );
    if (await hasTable(conn, "sb_pinfo"))
      await conn.query(
        "DELETE FROM sb_pinfo WHERE shiftboard_id = ? OR (? <> '' AND email = ?)",
        [shiftboardId, email, email]
      );

    // unversioned tables: a plain delete is the end of it
    const [photos] = await conn.query<RowDataPacket[]>(
      "SELECT id, file_ref, original_ref FROM op_photos WHERE shiftboard_id = ?",
      [shiftboardId]
    );
    photoFiles = [
      ...new Set(photos.flatMap((p) => [p.file_ref, p.original_ref])),
    ].filter(Boolean);
    if (photos.length)
      await conn.query("DELETE FROM op_photo_thumbs WHERE photo_id IN (?)", [
        photos.map((p) => p.id),
      ]);
    for (const table of [
      "op_access_log",
      "op_telemetry",
      "op_game_progress",
      "op_training_progress",
      "op_training_quiz_pass",
      "op_training_refresher",
    ])
      await conn.query(`DELETE FROM ${table} WHERE shiftboard_id = ?`, [
        shiftboardId,
      ]);
    if (email) {
      await conn.query("DELETE FROM op_messages WHERE email = ?", [email]);
      // to them, or from them (the contact form replies to the sender)
      await conn.query(
        "DELETE FROM op_email_queue WHERE `to` = ? OR reply_to = ?",
        [email, email]
      );
    }

    // versioned tables (#620): the history goes too. The account goes last.
    const byId = "shiftboard_id = ?";
    for (const table of [
      "op_volunteer_roles",
      "op_form_responses",
      "op_form_decisions",
      "op_lead_prefs",
      "op_lead_assignments",
      "op_photos",
    ])
      await purge(conn, table, byId, [shiftboardId]);
    await scrubHistory(conn, "op_volunteer_shifts", byId, [shiftboardId]);
    // Passes stay counted and stop being anyone's. One already fetched stays
    // out of the pool (the person has the file); one only assigned goes back.
    const theirPass = `${byId} OR assigned_email = ?`;
    const passParams = [shiftboardId, email || null];
    await conn.query(
      `UPDATE op_saps
       SET changed_by = ${BY},
         assigned_at = IF(status = 'assigned', NULL, assigned_at),
         status = IF(status = 'assigned', 'available', status),
         shiftboard_id = NULL, assigned_email = NULL
       WHERE ${theirPass}`,
      passParams
    );
    await scrubHistory(conn, "op_saps", theirPass, passParams);
    await purge(conn, "op_sap_offbook", "linked_shiftboard_id = ? OR email = ?", [
      shiftboardId,
      email || null,
    ]);
    await purge(conn, "op_role_grant_roster", "email = ?", [email || null]);
    await purge(conn, "op_volunteers", byId, [shiftboardId]);

    // the id alone, so sessions still signed in as it are refused (authz.ts)
    await conn.query(
      `INSERT INTO op_account_erasures (shiftboard_id) VALUES (?)
       ON DUPLICATE KEY UPDATE erased_at = NOW()`,
      [shiftboardId]
    );

    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    // the session settings above must not go back into the pool
    conn.destroy();
  }

  // Outside the transaction and best-effort: the account is already gone.
  const warnings: string[] = [];
  for (const ref of photoFiles) {
    try {
      await deletePhotoFile(ref);
    } catch (error) {
      warnings.push("A photo file could not be removed.");
      console.error(`[erase] photo file ${ref}:`, error);
    }
  }
  for (const gap of criticalGaps) {
    try {
      const { bodyText, subject } = await emailText(
        pool,
        "email.critical-opening",
        {
          by: "account deletion",
          day: gap.datename ? `${gap.datename} ${gap.date}` : gap.date,
          link: `${APP_BASE_URL}/shifts/${gap.shift_times_id}/volunteers`,
          position: gap.position,
          time: gap.start_time_text ? `at ${gap.start_time_text}` : "",
          volunteer: "a deleted account",
        }
      );
      await enqueueEmail({
        to: CONTACT_RECIPIENTS["Volunteer Coordinator"],
        subject,
        bodyText,
        category: "critical-drop",
      });
    } catch (error) {
      warnings.push("A critical-opening email could not be queued.");
      console.error("[erase] critical-opening email:", error);
    }
  }
  return { warnings };
};
