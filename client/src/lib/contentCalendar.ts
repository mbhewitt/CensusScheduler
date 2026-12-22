import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import { emailText } from "@/lib/emailTemplates";
import { canEmailSql } from "@/lib/exclusions";
import { pool } from "lib/database";
import { enqueueEmail } from "lib/mail";

// #850 yearly content calendar (migration 048): db reads + reminders

export {
  CALENDAR_STATUSES,
  type CalendarStatus,
  type ICalendarEntry,
  nextYearDate,
  REMIND_DAYS,
} from "@/lib/contentCalendar.logic";
import { type ICalendarEntry, REMIND_DAYS } from "@/lib/contentCalendar.logic";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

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

// Daily: email each owner whose entry is due in 7 days or today and isn't
// published. The queue's category is the record, so each goes once.
export const sendCalendarReminders = async ({ dryRun = false } = {}) => {
  const [due] = await pool.query<RowDataPacket[]>(
    `SELECT c.entry_id, c.owner_id, c.title, c.link, DATE_FORMAT(c.update_by, '%Y-%m-%d') AS ub,
       DATEDIFF(c.update_by, DATE(${NOW_PT})) AS days,
       v.email, COALESCE(NULLIF(v.playa_name, ''), v.world_name) AS name
     FROM op_content_calendar c
     JOIN op_volunteers v ON v.shiftboard_id = c.owner_id
       AND v.delete_volunteer = false AND COALESCE(v.email, '') <> ''
     WHERE c.status <> 'published'
       AND ${canEmailSql("c.owner_id")}
       AND DATEDIFF(c.update_by, DATE(${NOW_PT})) IN (?)
       AND NOT EXISTS (SELECT 1 FROM op_email_queue q
         WHERE q.category = CONCAT('calendar-', c.entry_id, '-',
           DATEDIFF(c.update_by, DATE(${NOW_PT}))))`,
    [REMIND_DAYS]
  );
  if (!dryRun)
    for (const r of due) {
      const { bodyText, subject } = await emailText(
        pool,
        "email.calendar-reminder",
        {
          due: r.days === 0 ? "today" : `on ${r.ub}`,
          link: `${APP_BASE_URL}${r.link ?? "/content-calendar"}`,
          name: r.name ?? "",
          title: r.title,
        }
      );
      await enqueueEmail({
        bodyText,
        category: `calendar-${r.entry_id}-${r.days}`,
        recipientShiftboardId: Number(r.owner_id),
        subject,
        to: r.email,
      });
    }
  return { due: due.length, dryRun };
};
