// #757 (with #761): every email Census sends, in one list: when it goes, to
// whom, and which text it uses. The catalog page reads this, and the counts of
// what was really sent come from the queue, so a category missing here still
// shows up there.
import { EMAIL_TEMPLATES, type EmailSlug } from "@/lib/emailTemplates";

export interface IEmailKind {
  // queue category; a trailing "*" matches every category that starts that way
  category: string;
  name: string;
  sentBy: "An admin" | "Server job" | "The app" | "A volunteer's own request";
  text: { slug: EmailSlug; variant?: string }[];
  // what happens to someone who unsubscribed (Do Not Contact is always skipped
  // by the queue)
  unsubscribed: "job" | "sent" | "skipped";
  when: string;
  who: string;
}

const PAST = " Shifts that are already over email nobody.";

export const EMAIL_CATALOG: IEmailKind[] = [
  {
    category: "assignment",
    name: "Shift assigned",
    sentBy: "The app",
    text: [
      { slug: "email.assignment.self", variant: "You signed yourself up" },
      { slug: "email.assignment.by-other", variant: "Someone else added you" },
      {
        slug: "email.lead-round",
        variant: "A round of lead and driver shifts is published",
      },
    ],
    unsubscribed: "skipped",
    when: `As soon as someone is put on a shift, or a lead round is published.${PAST}`,
    who: "The volunteer on the shift, with a calendar invite.",
  },
  {
    category: "removal",
    name: "Removed from a shift",
    sentBy: "The app",
    text: [
      { slug: "email.removal.self", variant: "You removed yourself" },
      { slug: "email.removal.by-other", variant: "Someone else removed you" },
    ],
    unsubscribed: "skipped",
    when: `As soon as someone comes off a shift.${PAST}`,
    who: "The volunteer who came off, with a calendar cancellation.",
  },
  {
    category: "shift-canceled",
    name: "Shift canceled",
    sentBy: "The app",
    text: [{ slug: "email.shift-canceled" }],
    unsubscribed: "skipped",
    when: `As soon as a shift is canceled.${PAST}`,
    who: "Everyone on that shift.",
  },
  {
    category: "shift-restored",
    name: "Canceled shift is back on",
    sentBy: "The app",
    text: [{ slug: "email.shift-restored" }],
    unsubscribed: "skipped",
    when: `As soon as a canceled shift is restored.${PAST}`,
    who: "Everyone still on that shift.",
  },
  {
    category: "shift-rescheduled",
    name: "Shift moved",
    sentBy: "The app",
    text: [{ slug: "email.shift-rescheduled" }],
    unsubscribed: "skipped",
    when: `As soon as a shift’s day or time changes.${PAST}`,
    who: "Everyone on that shift.",
  },
  {
    category: "critical-drop",
    name: "Critical position opened",
    sentBy: "The app",
    text: [{ slug: "email.critical-opening" }],
    unsubscribed: "sent",
    when: `As soon as someone comes off a position marked critical.${PAST}`,
    who: "The Volunteer Coordinator list.",
  },
  {
    category: "form-invite:*",
    name: "Invitation to fill in a form",
    sentBy: "The app",
    text: [{ slug: "email.form-invite" }],
    unsubscribed: "skipped",
    when: "When a form is published or someone is given its invite role. Once per person per form.",
    who: "Volunteers who hold the form’s invite role and not its hidden role, while the form is open.",
  },
  {
    category: "form-decision:*",
    name: "Decision on a form answer",
    sentBy: "An admin",
    text: [{ slug: "email.form-decision" }],
    unsubscribed: "skipped",
    when: "When an admin records a choice that is marked to send email. Once per choice.",
    who: "The volunteer who filled in the form.",
  },
  {
    category: "calendar-*",
    name: "Yearly text is due (content calendar)",
    sentBy: "The app",
    text: [{ slug: "email.calendar-reminder" }],
    unsubscribed: "skipped",
    when: "A daily job: 7 days before the update date and on the date, until the entry is marked published.",
    who: "The entry’s owner.",
  },
  {
    category: "shift-lead-nudge",
    name: "Shift lead wrap-up reminder",
    sentBy: "The app",
    text: [{ slug: "email.lead-nudge" }],
    unsubscribed: "sent",
    when: "A scheduled job, about an hour after a shift ends, if volunteers are not reviewed or checked in. Once per shift.",
    who: "That shift’s leads, or the Volunteer Coordinator list when it has none.",
  },
  {
    category: "shift-lead-nudge-catchup",
    name: "Shift lead wrap-up, all overdue shifts at once",
    sentBy: "An admin",
    text: [],
    unsubscribed: "sent",
    when: "Run by hand. One message per lead listing every shift still not wrapped up. Its text is built in.",
    who: "Leads of those shifts, copied to the Volunteer Coordinator list.",
  },
  {
    category: "shift-release",
    name: "Shifts are open",
    sentBy: "The app",
    text: [{ slug: "email.shift-release" }],
    unsubscribed: "sent",
    when: "Once, when a publishing window opens.",
    who: "One message to the mailing list set on the server, not to each volunteer.",
  },
  {
    category: "sap",
    name: "Setup Access Pass (SAP)",
    sentBy: "An admin",
    text: [{ slug: "email.sap" }],
    unsubscribed: "sent",
    when: "When an admin emails someone their pass.",
    who: "The person the pass is assigned to, with the pass attached.",
  },
  {
    category: "offline-link",
    name: "Link from a playa tablet",
    sentBy: "A volunteer's own request",
    text: [{ slug: "email.offline-link" }],
    unsubscribed: "sent",
    when: "When someone asks a tablet to email them a web link.",
    who: "That volunteer.",
  },
  {
    category: "contact-form",
    name: "Contact form message",
    sentBy: "A volunteer's own request",
    text: [],
    unsubscribed: "sent",
    when: "When someone sends the Contact form. The text is what they wrote.",
    who: "The address for the chosen recipient, copied to the Volunteer Coordinator list.",
  },
  {
    category: "welcome",
    name: "Welcome, new Shiftboard sign-up",
    sentBy: "Server job",
    text: [
      { slug: "email.welcome", variant: "In season" },
      { slug: "email.welcome.offseason-intake", variant: "Between seasons" },
    ],
    unsubscribed: "job",
    when: "A job outside the app, after someone joins through Shiftboard.",
    who: "New sign-ups from Shiftboard. People who start in the app are not covered.",
  },
  {
    category: "welcome-back",
    name: "Welcome back, returning volunteer",
    sentBy: "Server job",
    text: [{ slug: "email.welcome-back" }],
    unsubscribed: "job",
    when: "A job outside the app, in season.",
    who: "Returning volunteers who have no shift yet this year.",
  },
  {
    category: "offseason-welcome",
    name: "Welcome, first app sign-in between seasons",
    sentBy: "Server job",
    text: [{ slug: "email.welcome.offseason-login" }],
    unsubscribed: "job",
    when: "A daily job outside the app, after the event and until next year’s dates are loaded.",
    who: "People signing in for the first time who have had no welcome this year.",
  },
  {
    category: "nudge",
    name: "Checklist reminder",
    sentBy: "Server job",
    text: [],
    unsubscribed: "job",
    when: "A job outside the app; the queue counts show whether it is running.",
    who: "Volunteers with checklist items still open. Its text lives in the job.",
  },
  {
    category: "schedule_update",
    name: "Schedule update",
    sentBy: "Server job",
    text: [],
    unsubscribed: "job",
    when: "A job outside the app; the queue counts show whether it is running.",
    who: "Volunteers whose shifts changed. Its text lives in the job.",
  },
];

export const matchesCategory = (kind: IEmailKind, category: string) =>
  kind.category.endsWith("*")
    ? category.startsWith(kind.category.slice(0, -1))
    : category === kind.category;

// editable email text that no entry above uses yet: listed rather than lost
export const unlistedTemplates = () =>
  EMAIL_TEMPLATES.filter(
    (t) => !EMAIL_CATALOG.some((k) => k.text.some((x) => x.slug === t.slug))
  );
