import type { RowDataPacket } from "mysql2";

import {
  expandRoles,
  type Grant,
  isAllowed,
  type Permission,
} from "@/lib/permissions.logic";
import { pool } from "lib/database";

// SuperAdmin today, renamed Admin by #940 R3
const ROLE_ADMIN_ID = 1;

// can(): the server-side permission check (#804, #940). Grants live in
// op_permission_grant, windows in op_time_window (migration 045); matching is
// in permissions.logic.ts. This file only loads the facts.

export interface CanContext {
  onPlaya: boolean; // isOnPlayaRequest(req.cookies)
  shiftTimesId?: number; // the shift acted on
  subjectShiftboardId?: number; // the person acted on
}

// Which of `keys` are open now for the shift. Shift times are playa-local, so
// compare with Pacific NOW() like the check-in windows do. A NULL anchor is
// open-ended; with no shift, a shift-anchored window counts as closed.
const BOUND = (side: "end" | "start", open: string) =>
  `COALESCE(DATE_ADD(CASE w.${side}_anchor
      WHEN 'shift_start' THEN st.start_time
      WHEN 'shift_end' THEN st.end_time END,
    INTERVAL w.${side}_offset_min MINUTE), '${open}')`;
const openWindowKeys = async (keys: string[], shiftTimesId?: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT w.window_key
     FROM op_time_window AS w
     LEFT JOIN op_shift_times AS st
       ON st.shift_times_id = ? AND NOT st.remove_shift_time
     WHERE w.window_key IN (?)
       AND (st.shift_times_id IS NOT NULL
         OR (w.start_anchor IS NULL AND w.end_anchor IS NULL))
       AND CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles') BETWEEN
         ${BOUND("start", "1000-01-01")} AND ${BOUND("end", "9999-12-31")}`,
    [shiftTimesId ?? -1, keys]
  );
  return new Set(rows.map((r) => String(r.window_key)));
};

export const grantsFor = async (permission: Permission): Promise<Grant[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT grantee_type, grantee_id, relationship, subject, window_key, place
     FROM op_permission_grant WHERE permission = ?`,
    [permission]
  );
  return rows.map((r) => ({
    granteeId: r.grantee_id === null ? null : Number(r.grantee_id),
    granteeType: r.grantee_type,
    place: r.place,
    relationship: r.relationship,
    subject: r.subject,
    windowKey: r.window_key,
  }));
};

// the roles someone holds, plus every role those include (cascading roles,
// Mew 11/30); a cycle just stops growing
export const roleIdsOf = async (shiftboardId: number) => {
  const [[held], [includes]] = await Promise.all([
    pool.query<RowDataPacket[]>(
      `SELECT role_id FROM op_volunteer_roles
       WHERE shiftboard_id = ? AND NOT remove_role`,
      [shiftboardId]
    ),
    pool.query<RowDataPacket[]>(
      "SELECT role_id, included_role_id FROM op_role_include"
    ),
  ]);
  return expandRoles(
    held.map((r) => Number(r.role_id)),
    includes.map((r) => [Number(r.role_id), Number(r.included_role_id)])
  );
};

// who is on the shift, and whether in a lead position
const leadsOnShift = async (shiftTimesId: number, ids: number[]) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT vs.shiftboard_id, MAX(pt.lead) AS lead
     FROM op_volunteer_shifts AS vs
     JOIN op_shift_time_position AS stp
       ON stp.time_position_id = vs.time_position_id
       AND NOT stp.remove_time_position
     JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
     WHERE NOT vs.remove_shift AND stp.shift_times_id = ?
       AND vs.shiftboard_id IN (?)
     GROUP BY vs.shiftboard_id`,
    [shiftTimesId, ids]
  );
  return new Map(rows.map((r) => [Number(r.shiftboard_id), Boolean(r.lead)]));
};

// can() for several people acted on at once (one roster): one set of queries
export async function canEach(
  session: null | { shiftboardId: number },
  permission: Permission,
  ctx: Omit<CanContext, "subjectShiftboardId">,
  subjects: (number | undefined)[]
): Promise<boolean[]> {
  // non-positive ids (the tablet GUEST_SESSION, unfilled 0) are never a user
  const actor = session && session.shiftboardId > 0 ? session.shiftboardId : 0;
  const ids = [actor, ...subjects.filter((x): x is number => x !== undefined)];
  const [grants, roleIds, onShift] = await Promise.all([
    grantsFor(permission),
    actor ? roleIdsOf(actor) : new Set<number>(),
    ctx.shiftTimesId
      ? leadsOnShift(ctx.shiftTimesId, ids)
      : new Map<number, boolean>(),
  ]);
  const keys = [...new Set(grants.flatMap((g) => g.windowKey ?? []))];
  const openWindows = keys.length
    ? await openWindowKeys(keys, ctx.shiftTimesId)
    : new Set<string>();
  return subjects.map(
    (subject) =>
      // hard rules (#804), not grants: an Admin always keeps the permissions
      // page (no lockout); nobody sees or writes their own review
      (permission === "permissions:manage" && roleIds.has(ROLE_ADMIN_ID)) ||
      (!(permission.startsWith("reviews:") && actor > 0 && subject === actor) &&
        isAllowed(grants, {
          isSelf: actor > 0 && subject === actor,
          leadOnShift: onShift.get(actor) === true,
          onPlaya: ctx.onPlaya,
          onShift:
            onShift.has(actor) &&
            (subject === undefined || onShift.has(subject)),
          openWindows,
          roleIds,
          signedIn: actor > 0,
          subjectIsLead:
            subject === undefined ? null : (onShift.get(subject) ?? null),
        }))
  );
}

export async function can(
  session: null | { shiftboardId: number },
  permission: Permission,
  ctx: CanContext
): Promise<boolean> {
  const [ok] = await canEach(session, permission, ctx, [
    ctx.subjectShiftboardId,
  ]);
  return ok;
}

// can() for a position slot (the roster routes take a time_position_id)
export async function canOnPosition(
  session: null | { shiftboardId: number },
  permission: Permission,
  ctx: Omit<CanContext, "shiftTimesId"> & { timePositionId: number }
): Promise<boolean> {
  const [[row]] = await pool.query<RowDataPacket[]>(
    "SELECT shift_times_id FROM op_shift_time_position WHERE time_position_id = ?",
    [ctx.timePositionId]
  );
  return can(session, permission, {
    onPlaya: ctx.onPlaya,
    shiftTimesId: row ? Number(row.shift_times_id) : undefined,
    subjectShiftboardId: ctx.subjectShiftboardId,
  });
}

// #940 R7: canceling or restoring a shift time takes shift:cancel for that
// shift, whichever route does it (cancel button, shift time or type edit)
export async function canFlipCanceled(
  session: null | { shiftboardId: number },
  onPlaya: boolean,
  times: { canceled?: unknown; timeId: number }[]
): Promise<boolean> {
  const asked = times.filter((t) => t.canceled !== undefined);
  if (!asked.length) return true;
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT shift_times_id, canceled FROM op_shift_times WHERE shift_times_id IN (?)",
    [asked.map((t) => t.timeId)]
  );
  const was = new Map(
    rows.map((r) => [Number(r.shift_times_id), Boolean(r.canceled)])
  );
  for (const t of asked) {
    const prior = was.get(t.timeId);
    if (prior === undefined || prior === Boolean(t.canceled)) continue;
    if (
      !(await can(session, "shift:cancel", { onPlaya, shiftTimesId: t.timeId }))
    )
      return false;
  }
  return true;
}
