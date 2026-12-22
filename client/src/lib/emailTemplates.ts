import type { Pool } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

import { htmlToText } from "@/utils/richText";

// Editable email text (#795): subject and body, stored in op_content like
// the rest of the app copy (subject under "<slug>.subject"), edited on the
// Emails page, live once published. {{field}} is filled when the email is
// sent. The prod ETL welcome emails read the same rows (app_copy.py on
// prod-census) and keep their built-in text until a version is published.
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
    // #760: one email per person when a lead round is published
    fields: ["name", "shifts", "link", "count"],
    html: "<p>Hi {{name}},</p><p>Thank you for leading with Census! You've been scheduled for these shifts:</p><p>{{shifts}}</p><p>Calendar invites are attached. If something doesn't work, reply to this email.</p><p>Your shifts: {{link}}</p>",
    label: "Lead/driver shifts assigned (round published)",
    slug: "email.lead-round",
    subject: "Census: your lead shifts ({{count}})",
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
    fields: ["name", "title", "due", "link"],
    html: "<p>Hi {{name}},</p><p>Yearly text you own is due for its update {{due}}: {{title}}.</p><p>Update it, send it for review, then mark it published on the content calendar: {{link}}</p>",
    label: "Content calendar reminder (to the owner, #850)",
    slug: "email.calendar-reminder",
    subject: "Census: update due {{due}}: {{title}}",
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
  {
    fields: ["link", "shifts"],
    html: "<h2>Welcome to Black Rock City Census!</h2><p>You signed up to volunteer with Census — thank you. We're the team that answers the question, <em>“Who is Black Rock City?”</em> Every year we run the only real demographic survey of Burning Man: actual social science, gathered by volunteers like you, that helps the org and independent researchers understand our community. It's meaningful, it's genuinely fun, and it's one of the best ways to meet people from all over the city.</p><p>Ready to jump in? Pick your shifts here: {{link}}</p><h3>There's space for everyone</h3><p>However you like to show up, there's a Census role that fits — and most volunteers try more than one over the week. No experience needed; we'll train you. If you're deciding between departments, here are the main roles we're filling right now:</p><ul><li><p><strong>Gate Random Sampler</strong> — The heart of the science. At the Gate you'll greet arriving participants, count vehicles, and invite a randomly-selected few to take the census. Great if you love meeting people and staying on the move.</p></li><li><p><strong>Traffic Tamer</strong> — One of the first faces of the city. You'll help safely welcome and slow arriving vehicles so our samplers can reach people as they come in.</p></li><li><p><strong>Lab Host</strong> — Welcome folks at the Census Lab and explain what Census does and how our survey works. Friendly and more stationary — perfect if you like being the welcoming face.</p></li><li><p><strong>Data Entry</strong> — Turn completed surveys into real data from the cool comfort of our air-conditioned office. Focused work for the detail-lovers who make the numbers sing.</p></li></ul><h3>We especially need your help</h3><p>With the following shifts:</p><p>{{shifts}}</p><h3>Getting started</h3><ol><li><p>Sign in with your Burner Profile at {{link}}</p></li><li><p>Finish your quick training (Welcome + Basics, plus your role's course)</p></li><li><p>Browse the schedule and grab the shifts that work for you</p></li><li><p>Visit your <strong>Account</strong> page to join our <strong>Discord</strong> and subscribe to the <strong>Census mailing lists</strong> — that's how we stay in touch all season.</p></li></ol><h3>Just curious? Come by the lab</h3><p>Even if you're not sure about volunteering, come visit the <strong>Census Lab at 6:30 &amp; A</strong>. Browse our findings from previous years, meet the team, and see what we're about — no commitment, just come say hi.</p><p>Questions, or not sure where you'd fit? Just <strong>reply to this email</strong> — a real human Census Volunteer Coordinator will help you find your place.</p><p>See you in the dust,<br>The Census Volunteer Coordinators<br>Black Rock City Census</p>",
    label: "Welcome: new Shiftboard sign-up, in season (prod ETL)",
    slug: "email.welcome",
    subject: "Welcome to Black Rock City Census — come do some science with us",
  },
  {
    fields: ["link", "shifts"],
    html: "<h2>Welcome back to Black Rock City Census!</h2><p>Our records show you've volunteered with us before but haven't grabbed a shift yet this year. We'd love to have you back out there — you already know the drill, and experienced hands make a real difference on playa.</p><p>Ready? Sign in with your Burner Profile and pick your shifts: {{link}}</p><h3>We especially need your help</h3><p>With the following shifts:</p><p>{{shifts}}</p><p>A few reminders: many shifts include a meal, and the Open-Sunday gate-sampling shifts (🐿) come with a <strong>Friday Early Entry SAP</strong>. Come by the <strong>Census Lab at 6:30 &amp; A</strong> anytime to say hi.</p><p>Questions, or want help picking a shift? Just <strong>reply to this email</strong> — a real human Census Volunteer Coordinator will get right back to you.</p><p>See you in the dust,<br>The Census Volunteer Coordinators<br>Black Rock City Census</p>",
    label: "Welcome back: returning volunteer, in season (prod ETL)",
    slug: "email.welcome-back",
    subject: "Welcome back to Census — grab a shift?",
  },
  {
    fields: ["link", "year"],
    html: "<p>Hi there, and welcome to <strong>Black Rock City Census</strong>!</p><p>Thank you for signing up to volunteer with Census. <strong>Complete your sign-up by signing in at {{link}}</strong> — your one-stop shop for all Census volunteering.</p><p>You've joined us between seasons, so here's what to expect:</p><ul><li><p>We start populating your Census volunteer <strong>to-do list in January</strong>.</p></li><li><p><strong>{{year}} shifts open up in June</strong> — that's when you'll pick your shifts.</p></li></ul><p>There's nothing you need to do right now — we'll email you when it's time. Keep an eye out in the new year!</p><p>See you in the dust, and thank you for volunteering with Census.<br>— Census Volunteer Coordinators</p>",
    label: "Welcome: new Shiftboard sign-up, off-season (prod ETL)",
    slug: "email.welcome.offseason-intake",
    subject: "Welcome to Black Rock City Census — here's what's next",
  },
  {
    fields: ["name", "year", "unsubscribe"],
    html: "<p>Hi {{name}}, and welcome to Black Rock City Census!</p><p>Thank you for signing up to volunteer with Census — we're the team that answers the question, “Who is Black Rock City?” Every year we run the only real demographic survey of Burning Man: actual social science, gathered by volunteers like you.</p><p>You've joined us between seasons, so here's what to expect:</p><ul><li><p>We start populating your Census volunteer to-do list in January.</p></li><li><p>{{year}} shifts open up in June — that's when you'll pick your shifts.</p></li></ul><p>There's nothing you need to do right now — we'll email you when it's time. Keep an eye out in the new year!</p><p>volunteers.census.burningman.org is your one-stop shop for all Census volunteering — bookmark it.</p><p>See you in the dust, and thank you for volunteering with Census.<br>— Census Volunteer Coordinators</p><p>— — —<br>Don't want these emails? Click here to unsubscribe:<br>{{unsubscribe}}</p>",
    label: "Welcome: first app sign-in, off-season (prod ETL)",
    slug: "email.welcome.offseason-login",
    subject: "Welcome to Black Rock City Census — here's what's next",
  },
  {
    // #753: off until SHIFT_REMINDER_EMAIL=1
    fields: ["name", "day", "shifts", "link"],
    html: "<p>Hi {{name}},</p><p>You have a Census shift tomorrow, {{day}}:</p><p>{{shifts}}</p><p>If you can't make it, please remove yourself so someone else can take it: {{link}}</p>",
    label: "Shift tomorrow (reminder)",
    slug: "email.shift-reminder",
    subject: "Census: your shift tomorrow, {{day}}",
  },
  {
    // #753: off until TRAINING_REMINDER_EMAIL=1
    fields: ["name", "training", "day", "link"],
    html: "<p>Hi {{name}},</p><p>Your Census shift on {{day}} needs a training you haven't finished yet: {{training}}.</p><p>You'll find it on your Census checklist: {{link}}</p>",
    label: "Training not done before a shift (reminder)",
    slug: "email.training-reminder",
    subject: "Census: training to finish before your shift: {{training}}",
  },
  {
    // #753: off until OKTA_SIGN_IN_EMAIL=1
    fields: ["name", "link"],
    html: '<p>Hi {{name}},</p><p>You are signed up for a Census shift. Please also sign in once with your Burning Man account, using the "Sign in to Census" button: {{link}}</p>',
    label: "Signed up, never signed in with a Burning Man account",
    slug: "email.okta-sign-in",
    subject: "Census: please sign in once with your Burning Man account",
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
