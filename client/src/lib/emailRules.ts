// #757: emails declared as data. One object says when an email goes, to whom,
// which text it uses and who is due right now. The sender, the dry run and the
// catalog all read it, so they cannot disagree.
import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import { REMIND_DAYS } from "@/lib/contentCalendar.logic";
import type { IEmailKind } from "@/lib/emailCatalog";
import { emailText } from "@/lib/emailTemplates";
import { canEmailSql } from "@/lib/exclusions";
import { holdsAnySql } from "@/lib/formsDb";
import { pool } from "lib/database";
import { enqueueEmail } from "lib/mail";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// narrows a run to what just changed
export interface IEmailScope {
  formId?: number;
  roleId?: number;
  shiftboardId?: number;
}

export interface IEmailDue {
  category: string; // the queue row's category: also the record that it went
  shiftboardId: number;
  to: string;
  vars: Record<string, string>;
}

export interface IEmailRule extends IEmailKind {
  unit: string;
  // who is due now: opted-out people and those already sent are left out
  due: (scope: IEmailScope) => Promise<IEmailDue[]>;
}

// Returns how many are due. dryRun queues nothing.
export const runEmailRule = async (
  rule: IEmailRule,
  { dryRun = false, scope = {} as IEmailScope } = {}
) => {
  const due = await rule.due(scope);
  for (const d of dryRun ? [] : due) {
    const { bodyText, subject } = await emailText(
      pool,
      rule.text[0].slug,
      d.vars
    );
    await enqueueEmail({
      bodyText,
      category: d.category,
      recipientShiftboardId: d.shiftboardId,
      subject,
      to: d.to,
    });
  }
  return due.length;
};

// #844
export const FORM_INVITE: IEmailRule = {
  category: "form-invite:*",
  due: async (scope) => {
    const filters = [
      ["f.form_id", scope.formId],
      ["ivr.role_id", scope.roleId],
      ["v.shiftboard_id", scope.shiftboardId],
    ] as const;
    const where = filters.filter(([, v]) => v).map(([c]) => `AND ${c} = ?`);
    const params = filters.flatMap(([, v]) => (v ? [v] : []));
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT DISTINCT f.form_id, f.title, f.opens_at, (f.opens_at > ${NOW_PT}) AS not_yet,
        v.shiftboard_id, v.email, v.playa_name, v.world_name
      FROM op_forms f
      JOIN op_volunteer_roles ivr
        ON JSON_CONTAINS(f.invite_role_ids, CAST(ivr.role_id AS CHAR))
        AND ivr.remove_role = false
      JOIN op_volunteers v
        ON v.shiftboard_id = ivr.shiftboard_id AND v.delete_volunteer = false
      WHERE f.status = 'published'
        AND (f.closes_at IS NULL OR f.closes_at > ${NOW_PT})
        AND COALESCE(v.email, '') <> ''
        AND NOT ${holdsAnySql("f.hidden_role_ids", "v.shiftboard_id")}
        AND ${canEmailSql("v.shiftboard_id")}
        AND NOT EXISTS (SELECT 1 FROM op_email_queue q
          WHERE q.category = CONCAT('form-invite:', f.form_id) AND q.\`to\` = v.email)
        ${where.join(" ")}`,
      params
    );
    return rows.map((r) => ({
      category: `form-invite:${r.form_id}`,
      shiftboardId: r.shiftboard_id,
      to: r.email,
      vars: {
        form: r.title,
        link: `${APP_BASE_URL}/forms/${r.form_id}`,
        name: r.playa_name || r.world_name || "",
        opens: r.not_yet ? ` It opens ${String(r.opens_at).slice(0, 10)}.` : "",
      },
    }));
  },
  name: "Invitation to fill in a form",
  sentBy: "The app",
  text: [{ slug: "email.form-invite" }],
  unit: "people",
  unsubscribed: "skipped",
  when: "When a form is published or someone is given its invite role. Once per person per form.",
  who: "Volunteers who hold the form’s invite role and not its hidden role, while the form is open.",
};

// #850
export const CALENDAR_REMINDER: IEmailRule = {
  category: "calendar-*",
  due: async () => {
    const [rows] = await pool.query<RowDataPacket[]>(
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
    return rows.map((r) => ({
      category: `calendar-${r.entry_id}-${r.days}`,
      shiftboardId: Number(r.owner_id),
      to: r.email,
      vars: {
        due: r.days === 0 ? "today" : `on ${r.ub}`,
        link: `${APP_BASE_URL}${r.link ?? "/content-calendar"}`,
        name: r.name ?? "",
        title: r.title,
      },
    }));
  },
  name: "Yearly text is due (content calendar)",
  sentBy: "The app",
  text: [{ slug: "email.calendar-reminder" }],
  unit: "reminders",
  unsubscribed: "skipped",
  when: "A daily job: 7 days before the update date and on the date, until the entry is marked published.",
  who: "The entry’s owner.",
};
