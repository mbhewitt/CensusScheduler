import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import { emailText } from "@/lib/emailTemplates";
import { canEmailSql } from "@/lib/exclusions";
import { holdsAnySql } from "@/lib/formsDb";
import { pool } from "lib/database";
import { enqueueEmail } from "lib/mail";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// #844: "you're invited to fill in X", once per person per form. Due when the
// form is published (not closed) and the person holds its invite role and not
// its hidden role. Called after a form is saved and after a role is granted,
// so whichever happens last sends it. The email queue is the record of who
// got one (category form-invite:<id>). Returns how many are due; dryRun sends
// nothing (the email catalog's count, #757).
export const sendFormInvites = async (
  scope: { formId?: number; roleId?: number; shiftboardId?: number },
  { dryRun = false } = {}
) => {
  const filters = [
    ["f.form_id", scope.formId],
    ["ivr.role_id", scope.roleId],
    ["v.shiftboard_id", scope.shiftboardId],
  ] as const;
  const where = filters.filter(([, v]) => v).map(([col]) => `AND ${col} = ?`);
  const params = filters.flatMap(([, v]) => (v ? [v] : []));
  try {
    const [due] = await pool.query<RowDataPacket[]>(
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
    for (const r of dryRun ? [] : due) {
      const { bodyText, subject } = await emailText(pool, "email.form-invite", {
        form: r.title,
        link: `${APP_BASE_URL}/forms/${r.form_id}`,
        name: r.playa_name || r.world_name || "",
        opens: r.not_yet ? ` It opens ${String(r.opens_at).slice(0, 10)}.` : "",
      });
      await enqueueEmail({
        bodyText,
        category: `form-invite:${r.form_id}`,
        recipientShiftboardId: r.shiftboard_id,
        subject,
        to: r.email,
      });
    }
    return due.length;
  } catch (err) {
    // never fail the save / role grant over an email
    if (dryRun) throw err;
    console.error("[forms] invite emails failed", err);
    return 0;
  }
};
