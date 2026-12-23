import type { RowDataPacket } from "mysql2";

import {
  ROLE_CONTENT_EDITOR_ID,
  ROLE_FORM_EDITOR_ID,
  ROLE_SUPER_ADMIN_ID,
} from "@/constants";
import { pool } from "lib/database";

// Server-side authorization helpers for the /api/volunteers/[shiftboardId]/*
// family. `withAuth` already guarantees a valid session (logged in); these add
// the missing object-level check so a logged-in volunteer can only act on their
// OWN record, while admins can act on anyone's (the on-playa "admin helps a
// volunteer" workflow). See #410 (read IDOR) and #350 (passcode write).

// True if the given shiftboard_id holds the Admin or SuperAdmin role.
// True if the volunteer currently holds the role (e.g. an exclusion, #848).
export async function hasRole(
  shiftboardId: number,
  roleId: number
): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_volunteer_roles
     WHERE shiftboard_id = ? AND role_id = ? AND remove_role = false
     LIMIT 1`,
    [shiftboardId, roleId]
  );
  return rows.length > 0;
}

// #209: a session still signed in as an erased account is no session. An id
// that has an account again (a new sign-in) is not erased.
export async function hasBeenErased(shiftboardId: number): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_account_erasures AS e
     WHERE e.shiftboard_id = ?
       AND NOT EXISTS (
         SELECT 1 FROM op_volunteers AS v
         WHERE v.shiftboard_id = e.shiftboard_id
       )`,
    [shiftboardId]
  );
  return rows.length > 0;
}

export async function isAdmin(shiftboardId: number): Promise<boolean> {
  // #940 R3 (Mew 11/30): the old Admin role (2) is retired; SuperAdmin (1)
  // is now named Admin and is the only admin role
  return isSuperAdmin(shiftboardId);
}

// True if the given shiftboard_id holds the SuperAdmin role specifically (not
// plain Admin). Gates the SAP management endpoints, which are super-admin only.
export async function isSuperAdmin(shiftboardId: number): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1
     FROM op_volunteer_roles
     WHERE shiftboard_id = ?
       AND role_id = ?
       AND remove_role = false
     LIMIT 1`,
    [shiftboardId, ROLE_SUPER_ADMIN_ID]
  );
  return rows.length > 0;
}

// #844: SuperAdmin or FormEditor may create, edit and preview forms and see
// the answers (Mew 2026-11-29: the same group, for now).
export async function isFormEditor(shiftboardId: number): Promise<boolean> {
  return (
    (await isSuperAdmin(shiftboardId)) ||
    (await hasRole(shiftboardId, ROLE_FORM_EDITOR_ID))
  );
}

// #795 (Mew 2026-11-29): SuperAdmin or ContentEditor may draft and publish
// app copy and email text.
export async function isContentEditor(shiftboardId: number): Promise<boolean> {
  return (
    (await isSuperAdmin(shiftboardId)) ||
    (await hasRole(shiftboardId, ROLE_CONTENT_EDITOR_ID))
  );
}

// True if the session may act on `requestedShiftboardId`: it's their own
// record, or they're an admin.
export async function isOwnerOrAdmin(
  session: { shiftboardId: number },
  requestedShiftboardId: number
): Promise<boolean> {
  if (session.shiftboardId === requestedShiftboardId) return true;
  return isAdmin(session.shiftboardId);
}
