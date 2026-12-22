import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import { CALENDAR_REMINDER, runEmailRule } from "@/lib/emailRules";
import { pool } from "lib/database";

// #850 yearly content calendar (migration 048): db reads + reminders

export {
  CALENDAR_STATUSES,
  type CalendarStatus,
  type ICalendarEntry,
  nextYearDate,
  REMIND_DAYS,
} from "@/lib/contentCalendar.logic";
import type { ICalendarEntry } from "@/lib/contentCalendar.logic";

export const listEntries = async (year: number): Promise<ICalendarEntry[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.*, DATE_FORMAT(c.update_by, '%Y-%m-%d') AS ub,
       DATE_FORMAT(c.release_at, '%Y-%m-%d %H:%i') AS ra,
       COALESCE(NULLIF(v.playa_name, ''), v.world_name) AS owner_name
     FROM op_content_calendar c
     LEFT JOIN op_volunteers v ON v.shiftboard_id = c.owner_id
     WHERE c.year = ?
     ORDER BY COALESCE(c.update_by, DATE(c.release_at)) IS NULL,
       COALESCE(c.update_by, DATE(c.release_at)), c.entry_id`,
    [year]
  );
  return rows.map((r) => ({
    checklistItem: r.checklist_item,
    entryId: Number(r.entry_id),
    link: r.link,
    notes: r.notes,
    ownerId: r.owner_id === null ? null : Number(r.owner_id),
    ownerName: r.owner_name ?? null,
    releaseAt: r.ra,
    status: r.status,
    title: r.title,
    updateBy: r.ub,
    year: Number(r.year),
  }));
};

// #469: checklist items held back until their entry's release
export const hiddenChecklistItems = async (): Promise<string[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT checklist_item FROM op_content_calendar
     WHERE checklist_item IS NOT NULL AND release_at > ${NOW_PT}`
  );
  return rows.map((r) => String(r.checklist_item));
};

// Daily: email each owner whose entry is due. Who is due is declared in
// lib/emailRules.
export const sendCalendarReminders = async ({ dryRun = false } = {}) => ({
  due: await runEmailRule(CALENDAR_REMINDER, { dryRun }),
  dryRun,
});
