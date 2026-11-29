import type { Pool } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

import { htmlToText } from "@/utils/richText";

// Editable shift-email text (#795 step 9): stored in op_content like the
// rest of the app copy, edited on the SuperAdmin Emails page. {{field}} is
// filled when the email is sent. ponytail: bodies only; subjects + the ETL's
// welcome emails stay in code until someone asks to edit them.
export const EMAIL_TEMPLATES = [
  {
    fields: ["name", "via", "shift", "link"],
    html: "<p>Hi {{name}},</p><p>You're assigned to the following Census shift{{via}}:</p><p>{{shift}}</p><p>A calendar invite is attached.</p><p>Manage your shifts: {{link}}</p>",
    label: "Signed up for a shift",
    slug: "email.assignment.self",
  },
  {
    fields: ["name", "by", "shift", "link"],
    html: "<p>Hi {{name}},</p><p>You were assigned to the following Census shift {{by}}:</p><p>{{shift}}</p><p>A calendar invite is attached.</p><p>Manage your shifts: {{link}}</p>",
    label: "Added to a shift by someone else",
    slug: "email.assignment.by-other",
  },
  {
    fields: ["name", "via", "shift", "link"],
    html: "<p>Hi {{name}},</p><p>You've removed yourself{{via}} from the following Census shift:</p><p>{{shift}}</p><p>A calendar cancellation is attached — your calendar should drop the event automatically.</p><p>If this was a mistake, you can re-add yourself: {{link}}</p>",
    label: "Dropped a shift",
    slug: "email.removal.self",
  },
  {
    fields: ["name", "by", "shift", "link"],
    html: "<p>Hi {{name}},</p><p>You were removed from the following Census shift {{by}}:</p><p>{{shift}}</p><p>A calendar cancellation is attached — your calendar should drop the event automatically.</p><p>If this was a mistake, you can re-add yourself: {{link}}</p>",
    label: "Removed from a shift by someone else",
    slug: "email.removal.by-other",
  },
  {
    fields: ["name", "shift", "link"],
    html: "<p>Hi {{name}},</p><p>The following Census shift has been canceled:</p><p>{{shift}}</p><p>A calendar cancellation is attached — your calendar should drop the event automatically.</p><p>Manage your shifts: {{link}}</p>",
    label: "Shift canceled",
    slug: "email.shift-canceled",
  },
  {
    fields: ["name", "shift", "link"],
    html: "<p>Hi {{name}},</p><p>Good news — a Census shift you were on has been un-canceled. Your assignment is back on:</p><p>{{shift}}</p><p>A calendar invite is attached — your calendar should pick the event back up automatically.</p><p>Manage your shifts: {{link}}</p>",
    label: "Canceled shift is back on",
    slug: "email.shift-restored",
  },
  {
    fields: ["name", "shift", "before", "link"],
    html: "<p>Hi {{name}},</p><p>A Census shift you're on has moved. It was {{before}}; it's now:</p><p>{{shift}}</p><p>An updated calendar invite is attached. If the new time doesn't work for you, you can remove yourself from this shift without penalty: {{link}}</p>",
    label: "Shift rescheduled",
    slug: "email.shift-rescheduled",
  },
  {
    fields: ["name", "form", "opens", "link"],
    html: "<p>Hi {{name}},</p><p>You're invited to fill in {{form}}.{{opens}}</p><p>You'll find it on your Census checklist: {{link}}</p>",
    label: "Invited to fill in a form",
    slug: "email.form-invite",
  },
  {
    fields: ["name", "form", "decision", "link"],
    html: "<p>Hi {{name}},</p><p>Good news about your {{form}}: {{decision}}.</p><p>Watch your Census checklist for what's next: {{link}}</p>",
    label: "Form decision (only choices marked to email)",
    slug: "email.form-decision",
  },
] as const;

export type EmailSlug = (typeof EMAIL_TEMPLATES)[number]["slug"];

// saved text (or the built-in text) → plain-text email body
export const fillTemplate = (html: string, vars: Record<string, string>) =>
  // an empty field takes its leading spaces with it: "Hi {{name}}," → "Hi,"
  // a blank line between paragraphs, like the hand-built emails had
  htmlToText(html.replace(/<\/p>/gi, "</p>\n")).replace(
    /([ \t]*)\{\{(\w+)\}\}/g,
    (_, sp, k) => (vars[k] ? sp + vars[k] : "")
  );

export const emailBody = async (
  pool: Pool,
  slug: EmailSlug,
  vars: Record<string, string>
) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT html FROM op_content WHERE slug = ? AND valid_to IS NULL AND NOT is_draft",
    [slug]
  );
  const html =
    rows[0]?.html ?? EMAIL_TEMPLATES.find((t) => t.slug === slug)!.html;
  return fillTemplate(html, vars);
};
