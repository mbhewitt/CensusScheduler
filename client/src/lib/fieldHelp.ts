// #399: what each field on the Shift Types and Shift Positions setup forms
// does, and what goes wrong if it is filled in wrong. These are the built-in
// texts; a content editor changes them on the Shared text page (draft →
// publish like the rest of the copy). Each sentence was checked against what
// the app does with the field.

export const FIELD_HELP = {
  // shift type
  "type-name": {
    label: "Shift type: Name",
    text: "What volunteers see on the Shifts pages and in emails. Each shift type needs its own name.",
  },
  "type-category": {
    label: "Shift type: Category",
    text: "The group this shift type belongs to, set up on the Categories page. It sets the department. Shift types in the Training department are the ones offered as training times.",
  },
  "type-hidden-role": {
    label: "Shift type: Hidden from role",
    text: "People with this role do not see this shift type and cannot be signed up for it, even by an admin. Choose None to show it to everyone.",
  },
  "type-details": {
    label: "Shift type: Details",
    text: "What this kind of shift is. Volunteers see it on the shift’s page and in their shift emails. Put what one job does in that position’s Details instead.",
  },
  "type-core": {
    label: "Shift type: Core",
    text: "Saved with the shift type. Nothing in the app acts on it today.",
  },
  "type-off-playa": {
    label: "Shift type: Off playa",
    text: "For shifts away from the event, such as meetings. They show on the web Shifts page but not on the Census Lab tablets, and a release date for all shifts does not hold them back. Checking it on an on-playa shift hides that shift on the tablets.",
  },
  "type-check-in-default": {
    label: "Shift type: Check in by default",
    text: "Volunteers are marked checked in as soon as they sign up, so a lead unchecks only the ones who did not come. Turning it on also checks in everyone already signed up.",
  },
  // position
  "position-name": {
    label: "Position: Name",
    text: "The name of the job. Volunteers choose it when they sign up. Shift types share positions, so a change here changes every shift type that uses it.",
  },
  "position-critical": {
    label: "Position: Critical",
    text: "A position that must not go empty. When someone is removed from it, the volunteer coordinators are emailed. It is also part of the lead and driver scheduling round.",
  },
  "position-lead": {
    label: "Position: Lead",
    text: "A shift lead. Whoever holds it gets the lead’s rights on that shift (see the Permissions page), is named as lead on printed shift sheets, gets the reminder after the shift and is part of the lead and driver scheduling round.",
  },
  "position-role": {
    label: "Position: Role",
    text: "Only people with this role can sign up. An admin can still add someone else and sees a warning. Choose None to let anyone sign up.",
  },
  "position-hidden-role": {
    label: "Position: Hidden from role",
    text: "People with this role do not see this position and cannot be signed up for it, even by an admin.",
  },
  "position-prerequisite": {
    label: "Position: Prerequisite",
    text: "The training this position needs, by category. When training times exist before the shift, the sign-up box asks for one. If there is none, it shows a warning but does not stop the sign-up. Choose None if no training is needed.",
  },
  "position-start-offset": {
    label: "Position: Start time offset",
    text: "Minutes. Saved, but not used today; for other hours, add a shift time.",
  },
  "position-end-offset": {
    label: "Position: End time offset",
    text: "Minutes. Saved, but not used today; for other hours, add a shift time.",
  },
  "position-details": {
    label: "Position: Details",
    text: "What this job does. Volunteers see it when they choose the position and in their shift emails. Do not repeat the shift type’s Details.",
  },
  "type-positions": {
    label: "Shift type: Positions section",
    text: "The jobs on this shift type. Their settings are changed on the Positions page.",
  },
  "type-times": {
    label: "Shift type: Times section",
    text: "Each time is one shift on the schedule, with its own slots and CSP.",
  },
  "type-add-position": {
    label: "Add position: Position",
    text: "The job to add to this shift type. New jobs are made on the Positions page.",
  },
  "type-add-position-fixed": {
    label: "Add position: settings taken from the position",
    text: "Critical, Lead, Role, Prerequisite, the offsets and Details come from the position. Change them on the Positions page.",
  },
  // one shift time
  "time-canceled": {
    label: "Shift time: Cancel this shift",
    text: "The time stays on the schedule, marked canceled, and everyone signed up is emailed. Unchecking it emails them that it is back on.",
  },
  "time-day": {
    label: "Shift time: Day",
    text: "The event day, from the Dates page. Add the day there first if it is missing. Changing it emails everyone signed up.",
  },
  "time-start": {
    label: "Shift time: Start time",
    text: "When the shift starts, Pacific time. Changing it emails everyone signed up.",
  },
  "time-end": {
    label: "Shift time: End time",
    text: "When the shift ends, Pacific time. It must be after the start. Changing it emails everyone signed up.",
  },
  "time-meal": {
    label: "Shift time: Meal",
    text: "The meal that goes with this shift, so people know whether to eat beforehand. Shown in shift emails and on printed shift sheets.",
  },
  "time-instance": {
    label: "Shift time: Instance",
    text: "A short label that tells this time apart from the shift type’s other times. Each one must be different. Volunteers do not see it.",
  },
  "time-notes": {
    label: "Shift time: Notes",
    text: "Anything special about this one time. Shown on the shift’s page and in shift emails.",
  },
  "time-alias": {
    label: "Shift time: Alias",
    text: "The name this position shows on this shift. Keep the position’s own name unless this shift calls it something else.",
  },
  "time-slots": {
    label: "Shift time: Slots",
    text: "How many people this position needs on this shift. Sign-up closes when they are filled; only an admin can add more.",
  },
  "time-csp": {
    label: "Shift time: CSP",
    text: "Census Shift Points (CSP) this shift adds to a volunteer’s scheduled total, from 0 to 100. Requirements such as early entry count this total.",
  },
} as const;

export type FieldHelpKey = keyof typeof FIELD_HELP;
export const fieldHelpSlug = (key: FieldHelpKey) => `field.${key}`;
