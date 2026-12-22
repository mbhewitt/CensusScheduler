// End of shift practice (#959): report your finishing clicker number to the
// Shift Lead and put the folded forms in order for bagging. From the 2026
// Random Sampling Guide ("Throughout the Shift", "Closing the Shift"), the
// Random Sampling course ("Closing the Shift") and the 2026 Gate Sampling
// Shift Lead Guide ("Closing the Shift"). Every form here is made up. Pure:
// the page plays it, the API checks completion with it.

import type { OrderStep } from "@/lib/tapOrder";

interface Base {
  ask: string;
  cite: string;
  hint?: string;
  id: string;
  stage: "Guided" | "Mixed" | "On your own";
  topic: string;
}
export type Task = Base &
  (
    | { choices: { ok?: boolean; text: string }[]; kind: "pick"; why: string }
    | { clicker: number; kind: "report"; why: string }
    | { kind: "order"; steps: OrderStep[] }
  );

const CLOSING = "Random Sampling Guide: Closing the Shift";
const COURSE = "Random Sampling course: Closing the Shift";
const LEADS = "Gate Sampling Shift Lead Guide: Closing the Shift";

// a folded bundle: every form from one vehicle
const bundle = (n: number, what: string): OrderStep => ({
  id: `c${n}`,
  label: `Clicker #${n}: ${what}`,
  rank: n,
});
const person = (n: number): OrderStep => ({
  id: `p${n}`,
  label: `Person ${n} of 4`,
  rank: n,
});

export const TASKS: Task[] = [
  {
    id: "keep",
    kind: "pick",
    stage: "Guided",
    topic: "Don't zero your clicker",
    ask: "A Shift Lead says the shift is about to end. Your clicker reads 87. What do you do with it?",
    hint: "Someone still needs that number.",
    choices: [
      { text: "Zero it, ready for the next team" },
      { ok: true, text: "Leave the count on it" },
      { text: "Keep clicking vehicles on your way back" },
    ],
    why: "Do not zero your clicker until your Shift Leads have recorded your final clicker number.",
    cite: CLOSING,
  },
  {
    id: "report",
    kind: "report",
    clicker: 87,
    stage: "Guided",
    topic: "Reporting your final clicker number",
    ask: "At the Data Beast your Shift Lead asks for your lane's clicker number. Read your clicker and report it.",
    why: "Your Shift Lead records it on the shift roster and on the data collection envelope for your lane.",
    cite: LEADS,
  },
  {
    id: "reset",
    kind: "pick",
    stage: "Guided",
    topic: "When the clicker is reset",
    ask: "When does the clicker go back to zero?",
    hint: "After something has been written down.",
    choices: [
      {
        ok: true,
        text: "After the Shift Lead has recorded it, when the bag is restocked",
      },
      { text: "As soon as your last vehicle has passed" },
      { text: "Never: the next team carries on from your number" },
    ],
    why: "Once the number is recorded, the bag is restocked: the clicker is checked, reset to zero and attached to the “A” bag for the next shift.",
    cite: LEADS,
  },
  {
    id: "fold",
    kind: "pick",
    stage: "Guided",
    topic: "What gets folded together",
    ask: "Which forms are folded in half together?",
    hint: "Data entry needs to see who travelled together.",
    choices: [
      { text: "All the forms from your lane" },
      { text: "Only the Skip and Vehicle Veto forms" },
      { ok: true, text: "All the forms from the same vehicle" },
    ],
    why: "Forms from the same vehicle are folded in half together, to help the Data Entry team.",
    cite: "Random Sampling Guide: Throughout the Shift",
  },
  {
    id: "bundles",
    kind: "order",
    stage: "On your own",
    topic: "Ordering bundles by clicker number",
    ask: "Your interval was 3. Put these folded bundles in order for bagging, lowest clicker number first.",
    steps: [
      bundle(12, "2 forms"),
      bundle(3, "1 form"),
      bundle(9, "3 forms"),
      bundle(6, "2 forms"),
    ],
    cite: COURSE,
  },
  {
    id: "within",
    kind: "order",
    stage: "On your own",
    topic: "Ordering one vehicle's forms",
    ask: "The bundle for clicker #6 holds four people's forms. Put them in order.",
    steps: [person(3), person(1), person(4), person(2)],
    cite: COURSE,
  },
  {
    id: "mixed",
    kind: "order",
    stage: "Mixed",
    topic: "Skip and Vehicle Veto forms keep their place",
    ask: "A busier shift, interval 4. Put it all in order, lowest clicker number first.",
    steps: [
      bundle(16, "1 form, Vehicle Veto"),
      bundle(4, "2 forms"),
      bundle(20, "3 forms"),
      bundle(8, "1 form, Skip"),
      bundle(24, "1 form"),
      bundle(12, "4 forms"),
    ],
    cite: COURSE,
  },
  {
    id: "gap",
    kind: "pick",
    stage: "Mixed",
    topic: "A missing clicker number",
    ask: "Interval 3. You have forms for clicker #3 and #9, but nothing for #6. What now?",
    choices: [
      { text: "Change #9 to #6 so there is no gap" },
      {
        ok: true,
        text: "Check your bag and lab coat pockets, and tell a Shift Lead",
      },
      { text: "Leave it; data entry will work it out" },
    ],
    why: "If you have lost count or mislabeled forms, flag down your Shift Leads and explain. A form can also be hiding in a pocket or at the bottom of a bag.",
    cite: "Random Sampling Guide: Throughout the Shift",
  },
  {
    id: "all",
    kind: "pick",
    stage: "Mixed",
    topic: "What you hand back",
    ask: "What goes back to the Shift Leads?",
    choices: [
      { text: "Completed forms only; keep the rest for your next shift" },
      { text: "Whatever is in the bag; pockets can wait until you get home" },
      {
        ok: true,
        text: "All surveys, materials and your clicker, from the bag and your lab coat pockets",
      },
    ],
    why: "Give the Shift Leads all of your surveys, materials and your clicker. Check your lab coat pockets as well as your sampling bag.",
    cite: CLOSING,
  },
];

export const TASK_IDS = TASKS.map((t) => t.id);
