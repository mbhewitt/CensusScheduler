import type { RowDataPacket } from "mysql2";

import { SHIFT_NOT_PAST_SQL } from "@/components/api/assignmentNotify";
import { ROLE_CENSUS_DRIVER_ID, ROLE_LEAD_INVITE_ID } from "@/constants";
import { hiddenFromSql, holds } from "@/lib/exclusions";
import { pool } from "lib/database";

// #760 (Mew 2026-11-30): lead + driver assignment round. Invitees: LeadInvite
// (hand-picked by admins) for lead/critical positions; Census Driver (a
// standing role) for the positions that require it. A position's own role is
// still required (Shift Lead for leads), and #848 exclusions still hide.

export const PREFS = ["preferred", "if_needed", "cant"] as const;
export type Pref = (typeof PREFS)[number];

// upcoming lead / critical slots (aliases stp, pt, st, sn, sc, d)
const SCOPE_JOINS = `op_shift_time_position stp
  JOIN op_position_type pt ON pt.position_type_id = stp.position_type_id
    AND (pt.lead OR pt.critical) AND NOT pt.delete_position
  JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
    AND NOT st.remove_shift_time AND NOT st.canceled
  JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
  LEFT JOIN op_shift_category sc ON sc.shift_category_id = sn.shift_category_id
  LEFT JOIN op_dates d ON d.date_id = st.start_date_id`;
const SCOPE_WHERE = `NOT stp.remove_time_position AND ${SHIFT_NOT_PAST_SQL}`;

// SQL: volunteer `who` (a column or an integer) may be asked about this slot
const eligibleSql = (who: string) => `
  (pt.role_id IS NULL OR ${holds("pt.role_id", who)})
  AND (${holds(String(ROLE_LEAD_INVITE_ID), who)}
    OR pt.role_id = ${ROLE_CENSUS_DRIVER_ID})
  AND NOT ${hiddenFromSql(who)}`;

export interface IRoundShift {
  category: null | string;
  date: null | string;
  datename: null | string;
  endTime: string;
  position: string;
  shiftName: string;
  slots: number;
  startTime: string;
  timeLabel: string;
  timePositionId: number;
}

const SHIFT_COLUMNS = `
  stp.time_position_id AS timePositionId, stp.slots,
  pt.position, sn.shift_name AS shiftName, sc.shift_category AS category,
  DATE_FORMAT(d.date, '%Y-%m-%d') AS date, d.datename,
  st.start_time AS startTime, st.end_time AS endTime,
  CONCAT_WS(' – ', COALESCE(st.start_time_text, st.start_time),
    COALESCE(st.end_time_text, st.end_time)) AS timeLabel`;
const SHIFT_ORDER =
  "ORDER BY d.date, st.start_time, sn.shift_name, pt.position";

const id = (n: number) => String(Math.trunc(n));

// the slots one volunteer is asked about, with their answer
export const myRoundShifts = async (me: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${SHIFT_COLUMNS}, p.pref
     FROM ${SCOPE_JOINS}
     LEFT JOIN op_lead_prefs p
       ON p.time_position_id = stp.time_position_id AND p.shiftboard_id = ${id(me)}
     WHERE ${SCOPE_WHERE} AND ${eligibleSql(id(me))}
     ${SHIFT_ORDER}`
  );
  return rows as (IRoundShift & { pref: null | Pref })[];
};

export const isRoundSlot = async (me: number, timePositionId: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM ${SCOPE_JOINS}
     WHERE ${SCOPE_WHERE} AND stp.time_position_id = ? AND ${eligibleSql(id(me))}`,
    [timePositionId]
  );
  return rows.length > 0;
};

const INVITEES_SQL = `(SELECT DISTINCT shiftboard_id FROM op_volunteer_roles
  WHERE role_id IN (${ROLE_LEAD_INVITE_ID}, ${ROLE_CENSUS_DRIVER_ID})
    AND NOT remove_role)`;

// Everything the scheduler sees (FormEditor/admin only: Mew 11/30 Q6).
// Nothing blocks (Q5): conflicts and history are shown, the scheduler decides.
export const roundSchedule = async () => {
  const [shifts] = await pool.query<RowDataPacket[]>(
    `SELECT ${SHIFT_COLUMNS} FROM ${SCOPE_JOINS} WHERE ${SCOPE_WHERE} ${SHIFT_ORDER}`
  );
  // every invitee x every slot they're eligible for, with their answer
  const [asks] = await pool.query<RowDataPacket[]>(
    `SELECT i.shiftboard_id AS shiftboardId,
       stp.time_position_id AS timePositionId, p.pref
     FROM ${INVITEES_SQL} i CROSS JOIN ${SCOPE_JOINS}
     LEFT JOIN op_lead_prefs p ON p.shiftboard_id = i.shiftboard_id
       AND p.time_position_id = stp.time_position_id
     WHERE ${SCOPE_WHERE} AND ${eligibleSql("i.shiftboard_id")}`
  );
  const [people] = await pool.query<RowDataPacket[]>(
    `SELECT v.shiftboard_id AS shiftboardId, v.playa_name AS playaName,
       v.world_name AS worldName
     FROM ${INVITEES_SQL} i
     JOIN op_volunteers v ON v.shiftboard_id = i.shiftboard_id
       AND NOT v.delete_volunteer`
  );
  // Q4 default: same position, all years, on-playa, worked
  const [history] = await pool.query<RowDataPacket[]>(
    `SELECT i.shiftboard_id AS shiftboardId, h.position, COUNT(*) AS n
     FROM op_shift_history h
     LEFT JOIN op_volunteer_aliases a ON a.secondary_shiftboard_id = h.shiftboard_id
     JOIN ${INVITEES_SQL} i ON i.shiftboard_id = COALESCE(a.primary_shiftboard_id, h.shiftboard_id)
     WHERE h.checked_in AND NOT h.canceled AND NOT h.off_playa
       AND h.position IS NOT NULL
     GROUP BY i.shiftboard_id, h.position`
  );
  // invitees' live signups (any shift, for overlaps) + everyone in a slot
  const [signups] = await pool.query<RowDataPacket[]>(
    `SELECT vs.shiftboard_id AS shiftboardId,
       vs.time_position_id AS timePositionId, st.start_time AS startTime,
       st.end_time AS endTime, v.playa_name AS playaName,
       v.world_name AS worldName
     FROM op_volunteer_shifts vs
     JOIN op_shift_time_position stp
       ON stp.time_position_id = vs.time_position_id
       AND NOT stp.remove_time_position
     JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
       AND NOT st.remove_shift_time AND NOT st.canceled
     LEFT JOIN op_dates d ON d.date_id = st.start_date_id
     LEFT JOIN op_volunteers v ON v.shiftboard_id = vs.shiftboard_id
     WHERE NOT vs.remove_shift AND ${SHIFT_NOT_PAST_SQL}
       AND (vs.shiftboard_id IN ${INVITEES_SQL}
         OR vs.time_position_id IN (SELECT stp.time_position_id
           FROM ${SCOPE_JOINS} WHERE ${SCOPE_WHERE}))`
  );
  const [drafts] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id AS shiftboardId, time_position_id AS timePositionId
     FROM op_lead_assignments`
  );
  return { asks, drafts, history, people, shifts, signups };
};
