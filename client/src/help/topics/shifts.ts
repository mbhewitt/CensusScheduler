import type { IHelpTopic } from "../types";

const TASK = "Shifts";
const PAGE = "/shifts/[timeId]/volunteers";

export const SHIFT_TOPICS: IHelpTopic[] = [
  {
    id: "shifts.browse",
    title: "Find a shift",
    task: TASK,
    screens: ["/shifts", "/volunteers/[shiftboardId]/schedule"],
    blocks: [
      {
        id: "open",
        md: `
Each card is one shift: the day, the time, the kind of shift, and **x / y filled** (places taken out of all places). Tap a card to see its positions, who is on it, and to sign up.

The colors are explained at the top of the list: **You're signed up**, **You can sign up** and **Unavailable**.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
You are not signed in, so you can look but not sign up. [Open Sign in](/sign-in) or read [how to sign in](help:account.sign-in).
`,
      },
      {
        id: "filters",
        md: `
### Narrow the list
Tap the filter button (the funnel). Your choices stay while you move around, until you close the browser tab or sign out.

- **Timeline**: **Present / Future** (the normal view), **Past**, or both.
- **Type**: one or more kinds of shift.
- **Date**: one or more days.
- **Availability**: **Open** or **Full**.
- **Reset all filters** puts everything back.

**No shifts match your filters.** means the choices leave nothing. Reset them.
`,
      },
      {
        id: "mine",
        when: "signed-in",
        md: `
### See your own shifts
In the filter, turn on **My Shifts**. Your own upcoming shifts have a **Remove** button on the card.
`,
      },
      {
        id: "why-not",
        md: `
### Why a shift looks unavailable
- **Full — no open spots**: every place is taken.
- **Requires the … role**: only volunteers who have that role can sign up. Ask a Volunteer Coordinator.
- **Overlaps your … shift**: you are already signed up for something at that time.
- **Canceled**: the shift will not happen.

Census Shift Points (CSP) measure shift work: each shift carries a number of them. Census adds them up, for example to check early-entry requirements.
`,
      },
    ],
    related: ["shifts.add", "shifts.detail"],
  },
  {
    id: "shifts.detail",
    title: "One shift: its places and its people",
    task: TASK,
    screens: [PAGE],
    blocks: [
      {
        id: "read",
        md: `
This page is one shift. From the top: the day, time and kind of shift; the button to sign up; details such as where to meet; **Positions**; and **Volunteers**.

- **Positions**: each job on this shift. **Filled / Total** is places taken out of all places. Census Shift Points (**CSP**) is what the position carries.
- **Volunteers**: who is signed up, by playa name and default world name, and in which position.

Tap a column heading to sort. To go back to the list, use the menu (☰, top left) and **Shifts**.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
On a narrow screen each position and each person is shown as a card instead of a table row. Scroll down to reach them all.
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
### What only Admins see here
- **Behavioral Standards** column: says who has not signed.
- **(excluded)** after a position: that person is not meant to be on this shift.
- **View account** in a row's **•••** menu opens that person's own page.
- **Edit this shift** changes the shift's time, notes and places. It saves a draft: nothing changes for anyone until the draft is published. See [how to edit a shift](help:shifts.edit).
`,
      },
      {
        id: "button",
        md: `
### The big button
**Add this shift** signs you up. **Add volunteer** means you may also sign up other people. See [how to add a shift](help:shifts.add).

A grey button means you cannot add anyone right now: you are not signed in, you are already on the shift, every place is taken, the shift is over, or it was canceled.
`,
      },
      {
        id: "share",
        md: `
**Share this shift** passes on a link to this page. It signs nobody up.
`,
      },
      {
        id: "canceled",
        when: "shift:canceled",
        md: `
### This shift is canceled
Nobody can be added. People already on it can still remove themselves, and leads can still check in anyone who turned up.
`,
      },
      {
        id: "cancel",
        when: "shift:cancel",
        md: `
### Cancel or restore
**Cancel shift** (or **Restore shift**) asks you to confirm and then emails everyone on the shift.
`,
      },
    ],
    related: ["shifts.add", "shifts.remove", "shifts.check-in"],
  },
  {
    id: "shifts.add",
    title: "Add a shift, for yourself or someone else",
    task: TASK,
    screens: ["dialog:add-volunteer", PAGE],
    blocks: [
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
> **You are not signed in.** The app does not know who you are, and adding a shift fails with "Please sign in to do that."

1. Tap **Cancel** if the window is open.
2. Tap **Sign in** (top right), choose your name and type your passcode. See [how to sign in](help:account.sign-in).
3. Open the menu (☰, top left), tap **Shifts**, then tap the shift again.
`,
      },
      {
        id: "whose",
        when: "signed-in & !shift:add-others",
        md: `
### Whose shift is this?
**Yours.** The **Volunteer** box already holds your name, and you can only choose yourself. You are changing your own schedule.
`,
      },
      {
        id: "whose-others",
        when: "shift:add-others",
        md: `
### Whose shift is this?
**The person named in the Volunteer box, which may not be you.** The box starts with your own name. Read it before you tap anything else.

- **For yourself**: leave your name there.
- **For someone else**: tap the box, type the first letters of their playa name or default world name, and tap their name. The shift goes on **their** schedule. Yours does not change.
`,
      },
      {
        id: "walk-up",
        when: "signed-in & on-playa & !shift:add-others",
        md: `
From 1 hour before a shift starts until 2 hours after it ends, anyone signed in on a pink tablet or the Census network can also add another person. The window then lets you choose their name in the **Volunteer** box.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. Tap **Add this shift** or **Add volunteer** on the shift page. A window opens. Nothing is saved yet.
2. **Volunteer**: check the name. That is who gets the shift.
3. **Position**: choose the job. **2 / 5** means 2 of 5 places are taken. Read the **Position Details** that appear.
4. If **Training time** and **Training position** appear, this shift needs training first: choose one of each.
5. Tap **Add this shift** or **Add volunteer** at the bottom of the window.
6. Wait for the green message "… has been added". The window closes by itself.
`,
      },
      {
        id: "effect",
        md: `
### What happens when you tap the button
- It is saved at once. There is no second "are you sure?".
- The person named in **Volunteer** takes one place in that position, and the lists on this page change.
- Census emails them the shift details and a calendar invitation, if they have an email address on file and the shift's date has not passed. If you added someone else, the email says you did. Email needs the internet, so on playa it can arrive later.
- From 1 hour before the start onwards, they are also marked **checked in** at the same time.
- For a shift on or before the Sunday the gates open, their arrival date is set to the day before their first such shift, unless they already chose an earlier day.
`,
      },
      {
        id: "see",
        md: `
### Where to see the result
- **Right here**: the name is in the **Volunteers** list on this page.
- **Your own shifts, any time**: [Open Shifts](/shifts), tap the filter button and turn on **My Shifts**.
- **Someone else's shift**: find the same shift again and read its **Volunteers** list.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window you were filling in, with your choices still there. Later, open the menu (☰, top left), tap **Shifts**, then tap this shift again.
`,
      },
      {
        id: "undo",
        when: "signed-in",
        md: `
### Changed your mind?
- **Before** you tap the button: tap **Cancel**. Nothing changes.
- **After**: in the **Volunteers** list, tap **•••** at the end of the row, choose **Remove shift** or **Remove volunteer**, and confirm. See [how to take someone off a shift](help:shifts.remove).
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **"… has been added already"**: that person is already on this shift. A person has one position per shift. To change it, remove them first, then add them again.
- **A position you cannot tap**: it is full, or it needs a role that person does not have.
- **"This shift overlaps …"**: they have another shift at the same time. Remove that one first.
- **"Please sign the Behavioral Standards first."**: they must agree to the Behavioral Standards before signing up on playa.
- **"These shifts open for sign-up on …"** or **"Sign-up for these shifts has closed."**: it is outside the sign-up dates.
- **"Please sign in to do that."**: you are not signed in, perhaps because the tablet signed you out.

An orange message while you are choosing is an early warning. If the problem is still there when you tap the button, a red message says why and **nothing is saved**.
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
As an Admin you get most of these as orange warnings and can still add. A canceled shift, or one the person is excluded from, cannot be overridden.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
> Census is in read-only mode right now. You can look, but nothing can be added or removed.
`,
      },
      {
        id: "pink-tablet",
        when: "pink-tablet",
        md: `
### This tablet is shared
When you have finished, tap your initials (top right) and **Sign out**. After 5 minutes without a touch the tablet signs you out by itself, and anything you had not yet added is gone.
`,
      },
    ],
    related: ["shifts.detail", "shifts.remove", "shifts.browse"],
  },
  {
    id: "shifts.remove",
    title: "Take someone off a shift",
    task: TASK,
    screens: ["dialog:remove-volunteer", PAGE],
    who: "signed-in",
    blocks: [
      {
        id: "whose",
        when: "shift:remove-others",
        md: `
You can remove other people from this shift. **Read the name in the window before you confirm**: it is their schedule that changes.
`,
      },
      {
        id: "steps",
        md: `
1. In the **Volunteers** list, tap **•••** at the end of the row.
2. Tap **Remove shift** (your own row) or **Remove volunteer**.
3. A window asks "Are you sure you want to remove … for …?".
4. Tap **Remove volunteer** to do it, or **Cancel** to keep them.

On the [Shifts list](/shifts), your own upcoming shifts also have a **Remove** button.

To change position on the same shift, remove the person and then [add them again](help:shifts.add) in the new position. The app does not move people in one step.
`,
      },
      {
        id: "effect",
        md: `
### What happens
The place opens for someone else, and Census emails the person a cancellation for their calendar. To undo it, [add the shift again](help:shifts.add); it only works if a place is still free.
`,
      },
      {
        id: "critical",
        md: `
### Critical positions
Some positions are **critical**: the shift needs them filled. You must tick **I understand this leaves a critical position unfilled**, and the volunteer coordinators are told.
`,
      },
      {
        id: "when",
        when: "!shift:remove-others",
        md: `
You can remove yourself until 2 hours after the shift ends. You cannot remove other people.
`,
      },
    ],
    related: ["shifts.add", "shifts.detail"],
  },
  {
    id: "shifts.review",
    title: "Write a shift review",
    task: TASK,
    screens: ["dialog:edit-review", PAGE],
    who: "shift:review",
    blocks: [
      {
        id: "how",
        md: `
1. In the **Volunteers** list, tap the speech bubble in the **Review** column. A grey bubble means no review yet.
2. **Rating** starts at **Meets expectations**. Change it if needed.
3. **Notes**: what a future lead should know. Stick to what happened on the shift, and leave out health and other private matters.
4. Tap **Update review**. The speech bubble turns pink.

Write reviews at the end of every shift. Say something specific about people who did well. For **Not a good fit**, note what happened. If something is too sensitive to type here, write only whom to ask.

**Earlier on this shift** shows what was written about this person on the same kind of shift before.
`,
      },
      {
        id: "who-sees",
        md: `
### Who can read it
Reviews are for the people who run shifts. Nobody can read or write a review of themselves, and a shift's lead cannot review another lead.
`,
      },
    ],
    related: ["shifts.detail"],
  },
  {
    id: "shifts.check-in",
    title: "Check in at a shift",
    task: TASK,
    screens: [PAGE],
    blocks: [
      {
        id: "switch",
        md: `
The **Check in** switch in the **Volunteers** list says the person turned up. On means checked in. Tap it again to undo. It saves at once.
`,
      },
      {
        id: "when",
        md: `
### When the switch can be tapped
- On a pink tablet or the Census network, anyone signed in can check people in from 1 hour before the start until 2 hours after the end.
- Without signing in, a pink tablet allows check-in only from 30 minutes before the start until 30 minutes after it.
- The shift's leads, and people who have been given the right to check others in, can do it at any time.

No switch in the row means it is not check-in time for you.
`,
      },
    ],
    related: ["shifts.detail"],
  },
];
