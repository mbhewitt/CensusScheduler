import type { Pool } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

import { htmlToText } from "@/utils/richText";

// Editable email text (#795): subject and body, stored in op_content like
// the rest of the app copy (subject under "<slug>.subject"), edited on the
// Emails page, live once published. {{field}} is filled when the email is
// sent.
export const EMAIL_TEMPLATES = [
  {
    fields: ["name", "via", "shift", "link", "position", "day"],
    html: "<p>Hi {{name}},</p><p>You're assigned to the following Census shift{{via}}:</p><p>{{shift}}</p><p>A calendar invite is attached.</p><p>Manage your shifts: {{link}}</p>",
    label: "Signed up for a shift",
    slug: "email.assignment.self",
    subject: "Census: assigned to {{position}} on {{day}}",
  },
  {
    fields: ["name", "by", "shift", "link", "position", "day"],
    html: "<p>Hi {{name}},</p><p>You were assigned to the following Census shift {{by}}:</p><p>{{shift}}</p><p>A calendar invite is attached.</p><p>Manage your shifts: {{link}}</p>",
    label: "Added to a shift by someone else",
    slug: "email.assignment.by-other",
    subject: "Census: assigned to {{position}} on {{day}}",
  },
  {
    fields: ["name", "via", "shift", "link", "position", "day"],
    html: "<p>Hi {{name}},</p><p>You've removed yourself{{via}} from the following Census shift:</p><p>{{shift}}</p><p>A calendar cancellation is attached — your calendar should drop the event automatically.</p><p>If this was a mistake, you can re-add yourself: {{link}}</p>",
    label: "Dropped a shift",
    slug: "email.removal.self",
    subject: "Census: you dropped {{position}} on {{day}}",
  },
  {
    fields: ["name", "by", "shift", "link", "position", "day"],
    html: "<p>Hi {{name}},</p><p>You were removed from the following Census shift {{by}}:</p><p>{{shift}}</p><p>A calendar cancellation is attached — your calendar should drop the event automatically.</p><p>If this was a mistake, you can re-add yourself: {{link}}</p>",
    label: "Removed from a shift by someone else",
    slug: "email.removal.by-other",
    subject: "Census: removed from {{position}} on {{day}}",
  },
  {
    fields: ["name", "shift", "link", "shiftName", "day"],
    html: "<p>Hi {{name}},</p><p>The following Census shift has been canceled:</p><p>{{shift}}</p><p>A calendar cancellation is attached — your calendar should drop the event automatically.</p><p>Manage your shifts: {{link}}</p>",
    label: "Shift canceled",
    slug: "email.shift-canceled",
    subject: "Census: {{shiftName}} on {{day}} canceled",
  },
  {
    fields: ["name", "shift", "link", "shiftName", "day"],
    html: "<p>Hi {{name}},</p><p>Good news — a Census shift you were on has been un-canceled. Your assignment is back on:</p><p>{{shift}}</p><p>A calendar invite is attached — your calendar should pick the event back up automatically.</p><p>Manage your shifts: {{link}}</p>",
    label: "Canceled shift is back on",
    slug: "email.shift-restored",
    subject: "Census: {{shiftName}} on {{day}} is back on",
  },
  {
    fields: ["name", "shift", "before", "link", "shiftName", "day", "time"],
    html: "<p>Hi {{name}},</p><p>A Census shift you're on has moved. It was {{before}}; it's now:</p><p>{{shift}}</p><p>An updated calendar invite is attached. If the new time doesn't work for you, you can remove yourself from this shift without penalty: {{link}}</p>",
    label: "Shift rescheduled",
    slug: "email.shift-rescheduled",
    subject: "Census: {{shiftName}} moved to {{day}} {{time}}",
  },
  {
    fields: ["name", "form", "opens", "link"],
    html: "<p>Hi {{name}},</p><p>You're invited to fill in {{form}}.{{opens}}</p><p>You'll find it on your Census checklist: {{link}}</p>",
    label: "Invited to fill in a form",
    slug: "email.form-invite",
    subject: "Census: you're invited to fill in {{form}}",
  },
  {
    fields: ["name", "form", "decision", "link"],
    html: "<p>Hi {{name}},</p><p>Good news about your {{form}}: {{decision}}.</p><p>Watch your Census checklist for what's next: {{link}}</p>",
    label: "Form decision (only choices marked to email)",
    slug: "email.form-decision",
    subject: "Census: {{form}}: {{decision}}",
  },
  {
    fields: ["position", "day", "time", "volunteer", "by", "link"],
    html: "<p>A critical position is now open and needs to be refilled.</p><p>Position: {{position}}<br>Shift: {{day}} {{time}}<br>Volunteer: {{volunteer}}<br>Removed by: {{by}}</p><p>Manage this shift's volunteers: {{link}}</p>",
    label: "Critical opening (to the volunteer coordinators)",
    slug: "email.critical-opening",
    subject: "[Census] CRITICAL OPENING: {{position}} on {{day}}",
  },
  {
    fields: ["shiftName", "when", "details", "link"],
    html: '<p>Your shift "{{shiftName}}" ({{when}}) ended about an hour ago. While it\'s fresh:</p><p>{{details}}</p><p>Open the shift: {{link}}</p><p>Thanks for leading! — BRC Census</p>',
    label: "Shift lead wrap-up reminder",
    slug: "email.lead-nudge",
    subject: "Census · Wrap-up needed — {{shiftName}} ({{when}})",
  },
  {
    fields: ["date"],
    html: "<p>Your Setup Access Pass is attached.</p><p>It is valid on or after {{date}}. Print it and present it together with your ticket or credential at the gate.</p><p>Yes, the pass is addressed to Matthew Hewitt — that is expected (all Census SAPs are issued under one name). Rest assured it will work for you. If you have any issues at the Gate, contact Census.</p><p>A SAP is not a ticket and does not grant access on its own.</p>",
    label: "Setup Access Pass (SAP)",
    slug: "email.sap",
    subject: "Your Census Setup Access Pass (SAP)",
  },
  {
    fields: ["label", "url"],
    html: "<p>You asked the Census Lab tablet to send you this link:</p><p>{{label}}<br>{{url}}</p><p>The tablets on playa have no internet, so open this once you're back online.</p>",
    label: "Link sent from a playa tablet",
    slug: "email.offline-link",
    subject: "Census: {{label}}",
  },
  {
    fields: ["year", "what", "link"],
    html: "<p>{{year}} Black Rock City Census {{what}} are open for sign-up: {{link}}</p>",
    label: "Shifts are open (mailing list and Discord)",
    slug: "email.shift-release",
    subject: "{{year}} Census {{what}} are open",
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

// published subject + body (or the built-in text) → plain-text email
export const emailText = async (
  pool: Pool,
  slug: EmailSlug,
  vars: Record<string, string>
) => {
  const t = EMAIL_TEMPLATES.find((x) => x.slug === slug)!;
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT slug, html FROM op_content WHERE slug IN (?, ?) AND valid_to IS NULL AND NOT is_draft",
    [slug, `${slug}.subject`]
  );
  const saved = (k: string) => rows.find((r) => r.slug === k)?.html;
  return {
    bodyText: fillTemplate(saved(slug) ?? t.html, vars),
    subject: fillTemplate(saved(`${slug}.subject`) ?? t.subject, vars)
      .replace(/\s+/g, " ")
      .trim(),
  };
};
