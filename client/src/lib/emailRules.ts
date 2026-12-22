// #757: emails declared as data. One object says when an email goes, to whom,
// which text it uses and who is due right now. The sender, the dry run and the
// catalog all read it, so they cannot disagree.
import dayjs from "dayjs";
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

// #753: the reminders the plan names that nothing sent. Each is off until its
// variable is "1"; a daily job (pages/api/cron/email-reminders) runs them.
const TODAY = `DATE(${NOW_PT})`;

// shifts from today on, one row per signed-up volunteer and position
export const SIGNUPS_AHEAD = `op_volunteer_shifts vs
  JOIN op_shift_time_position stp ON stp.time_position_id = vs.time_position_id
    AND stp.remove_time_position = false
  JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
    AND st.remove_shift_time = false AND st.canceled = false
  JOIN op_dates d ON d.date_id = st.start_date_id AND d.date >= ${TODAY}
  JOIN op_volunteers v ON v.shiftboard_id = vs.shiftboard_id`;

// signed up, not deleted, has an address, has not opted out
export const REACHABLE_SIGNUP = `vs.remove_shift = false
  AND v.delete_volunteer = false AND COALESCE(v.email, '') <> ''
  AND ${canEmailSql("v.shiftboard_id")}`;

const PERSON = `v.shiftboard_id, v.email,
  COALESCE(NULLIF(v.playa_name, ''), v.world_name) AS name`;

const notYetSent = (category: string) => `NOT EXISTS (SELECT 1
  FROM op_email_queue q WHERE q.category = ${category} AND q.\`to\` = v.email)`;

const HHMM = (column: string) =>
  `REGEXP_SUBSTR(${column}, '[0-9]{1,2}:[0-9]{2}')`;

const day = (date: string) => dayjs(date).format("dddd, MMM D");

const reminder = async (
  sql: string,
  toDue: (r: RowDataPacket) => Pick<IEmailDue, "category" | "vars">
): Promise<IEmailDue[]> => {
  const [rows] = await pool.query<RowDataPacket[]>(sql);
  return rows.map((r) => {
    const { category, vars } = toDue(r);
    return {
      category,
      shiftboardId: Number(r.shiftboard_id),
      to: r.email,
      vars: { name: r.name ?? "", ...vars },
    };
  });
};

export const SHIFT_REMINDER: IEmailRule = {
  category: "shift-reminder-*",
  due: () =>
    reminder(
      `SELECT ${PERSON}, DATE_FORMAT(d.date, '%Y-%m-%d') AS day,
         GROUP_CONCAT(CONCAT(sn.shift_name, ': ', pt.position, ', ',
           ${HHMM("st.start_time")}, ' to ', ${HHMM("st.end_time")})
           ORDER BY st.start_time SEPARATOR '\\n') AS shifts
       FROM ${SIGNUPS_AHEAD}
       JOIN op_position_type pt ON pt.position_type_id = stp.position_type_id
       JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
       WHERE ${REACHABLE_SIGNUP}
         AND d.date = DATE_ADD(${TODAY}, INTERVAL 1 DAY)
         AND ${notYetSent("CONCAT('shift-reminder-', d.date)")}
       GROUP BY v.shiftboard_id, d.date`,
      (r) => ({
        category: `shift-reminder-${r.day}`,
        vars: {
          day: day(r.day),
          link: `${APP_BASE_URL}/volunteers/${r.shiftboard_id}/info`,
          shifts: r.shifts,
        },
      })
    ),
  envSwitch: "SHIFT_REMINDER_EMAIL",
  name: "Shift tomorrow",
  sentBy: "The app",
  text: [{ slug: "email.shift-reminder" }],
  unit: "people",
  unsubscribed: "skipped",
  when: "A daily job, the day before the shift. One email per person for all of that day’s shifts.",
  who: "Volunteers on a shift that starts tomorrow.",
};

export const TRAINING_REMINDER: IEmailRule = {
  category: "training-reminder-*",
  due: () =>
    reminder(
      `SELECT ${PERSON}, t.training_id, t.training_name, YEAR(${TODAY}) AS year,
         DATE_FORMAT(MIN(d.date), '%Y-%m-%d') AS day
       FROM ${SIGNUPS_AHEAD}
       JOIN op_position_trainings ptr ON ptr.position_type_id = stp.position_type_id
         AND ptr.delete_position_training = false
       JOIN op_trainings t ON t.training_id = ptr.training_id
         AND t.delete_training = false AND t.role_id IS NOT NULL
       WHERE ${REACHABLE_SIGNUP}
         AND d.date <= DATE_ADD(${TODAY}, INTERVAL 14 DAY)
         AND NOT EXISTS (SELECT 1 FROM op_volunteer_roles vr
           WHERE vr.shiftboard_id = v.shiftboard_id AND vr.role_id = t.role_id
             AND vr.remove_role = false)
         AND ${notYetSent(`CONCAT('training-reminder-', t.training_id, '-', YEAR(${TODAY}))`)}
       GROUP BY v.shiftboard_id, t.training_id`,
      (r) => ({
        category: `training-reminder-${r.training_id}-${r.year}`,
        vars: {
          day: day(r.day),
          link: `${APP_BASE_URL}/volunteers/${r.shiftboard_id}/info`,
          training: r.training_name,
        },
      })
    ),
  envSwitch: "TRAINING_REMINDER_EMAIL",
  name: "Training not done before a shift",
  sentBy: "The app",
  text: [{ slug: "email.training-reminder" }],
  unit: "emails",
  unsubscribed: "skipped",
  when: "A daily job, from 14 days before the shift. Once a year per person and training.",
  who: "Volunteers whose shift needs a training they have not finished.",
};

export const OKTA_SIGN_IN: IEmailRule = {
  category: "okta-sign-in-*",
  due: () =>
    reminder(
      `SELECT DISTINCT ${PERSON}, YEAR(${TODAY}) AS year
       FROM ${SIGNUPS_AHEAD}
       WHERE ${REACHABLE_SIGNUP} AND COALESCE(v.okta_id, '') = ''
         AND ${notYetSent(`CONCAT('okta-sign-in-', YEAR(${TODAY}))`)}`,
      (r) => ({
        category: `okta-sign-in-${r.year}`,
        vars: { link: `${APP_BASE_URL}/sign-in` },
      })
    ),
  envSwitch: "OKTA_SIGN_IN_EMAIL",
  name: "Never signed in with a Burning Man account",
  sentBy: "The app",
  text: [{ slug: "email.okta-sign-in" }],
  unit: "people",
  unsubscribed: "skipped",
  when: "A daily job. Once a year per person.",
  who: "Volunteers with a shift ahead who have never signed in through Okta, the Burning Man sign-in service.",
};

export const REMINDERS = [SHIFT_REMINDER, TRAINING_REMINDER, OKTA_SIGN_IN];
