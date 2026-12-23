import type { IHelpTopic } from "../types";

const TASK = "Home and your checklist";
const INFO = "/volunteers/[shiftboardId]/info";

export const HOME_TOPICS: IHelpTopic[] = [
  {
    // first, so it leads when the page belongs to somebody else
    id: "home.another-volunteer",
    title: "Another volunteer's page",
    task: TASK,
    screens: [INFO],
    who: "admin & record:other",
    blocks: [
      {
        id: "whose",
        md: `
This page belongs to the person named at the top, **not to you**. The orange line and **Admin view** say so. What you change here changes their account.
`,
      },
      {
        id: "what",
        md: `
From the top:

- **Playa Name**, **Default World Name**, **Email**: theirs, shown only. [My profile](help:account.profile) in your own menu is still yours.
- **Census Volunteer Pre-playa Checklist**: theirs. Items under it work as they do on your own, and save to their account.
- **View my current shifts** (in the checklist): their shifts ([columns and buttons](help:home.shifts)).
- **Security**, **Update passcode**: sets their passcode ([how](help:account.passcode)). You cannot see the old one.
- **Settings**, **Receive emails from Census**: whether Census emails them.
- **Admin**, **Roles**: tap a role to add or remove it. It saves at once, with no confirm. A role marked **protected** cannot be changed here. A greyed role is one they do not have.
- **Admin**, **Notes**: type, then tap **Update notes**. Other people who can open this page read the notes: keep them factual and leave out private details.

To get back, use **Volunteers** in the line at the top, or your device's Back button.
`,
      },
    ],
  },
  {
    id: "home.checklist",
    title: "Your checklist",
    task: TASK,
    screens: ["/", INFO],
    who: "signed-in",
    blocks: [
      {
        id: "what",
        md: `
**Home** is your to-do list for the year. Get there from the menu (☰, top left), then **Home**.

- An empty box means **Action needed**, a green tick **Completed**.
- Finished items move under **View … completed items** at the bottom; tap it to see them.
- Tap an item's title to close or open it.
- Which items you see depends on your roles, your plans and the time of year.
`,
      },
      {
        id: "items",
        md: `
### The items
- **Learn more about Black Rock City Census…**: the welcome course. **I am already familiar with this information** marks it done.
- **View/Add Census shifts**: opens [Shifts](/shifts) ([how to add one](help:shifts.add)). It ticks itself at 6 Census Shift Points.
- **View my current shifts**: your shifts, right here ([what you can do with them](help:home.shifts)). It never ticks: it is always useful.
- **Tell us your plans for this year's event**: see below.
- **Review and sign the Behavioral Standards Agreement**: needed before a first shift ([how](help:account.behavioral-standards)).
- A yearly form, under its own name: tap **Fill in …**. You can change your answers until it closes.
- **Review and update your Burner Profile**: update it on the Burner Profile site, then tick **I have reviewed and updated my Burner Profile**.
- **Record your passcode for on-playa access**: **Set passcode** or **Update passcode** ([how](help:account.passcode)).
- **Complete required training courses**: the courses your shifts need, each **Completed** or **Not yet completed** ([about training](help:training.list)).
- **Two-minute training refresher**: shows some weeks after you finish a course, and again shortly before the event. Tap **Start the refresher** and answer a few questions from your courses. There is no score: it is only recorded that you did it.
- **Connect your Discord account (optional)**: off playa only. **Connect Discord** sends you to Discord to sign in, so Census helpers there can recognize you; it posts nothing. **Disconnect Discord** removes the link.
- **All items complete!** shows when nothing is left to do.
- A blue notice says when next year's shifts will be released. There is nothing to tap.
`,
      },
      {
        id: "plans",
        md: `
### Tell us your plans
- **Desired / Expected Arrival Date**: the day you expect to arrive. When you add a shift before the gates open, it may be filled in for you; change it if you come earlier. Not shown at the Lab.
- **Early Entry**: appears when your date is before the gates open. Choose whether Census should provide early entry or you have it through another department.
- **Where you will be camping**: how to find you.

Each saves by itself: the choices at once, the camping box when you tap outside it.
`,
      },
      {
        id: "sap",
        md: `
### Census Shift Points and early entry
Each shift carries **Census Shift Points (CSP)**. If your checklist shows a point total, or the Setup Access Pass item **Sign up for pre-event shifts to earn a Census SAP**, the item lists what is still needed. **SAP** is a Setup Access Pass, which lets you in before the gates open.

For **Sign up for pre-event shifts to earn a Census SAP** you need at least 12 points, plus a shift on each day listed as **Shift on …**, and the Behavioral Standards and any required training. A line turns green when it is met. Points count when you sign up. Changing your arrival date changes the days.

When you have earned one, a box above the items names the date. Once the pass is ready it has **Download your SAP**: print it before you travel.

### Camp and ticket items
If Census has you down as camping with Counter Culture or with Census Lab, or for a Census ticket, an item **Meet shift requirements for …** shows the points needed and how far you are. Camping with Census Lab also needs one or two **Census Lab Steward** (Camp Steward) shifts.

Census Staff see **Staff — Early entry confirmed** and no point totals.
`,
      },
      {
        id: "sidebar",
        md: `
Beside the list, **Your Census so far** counts your years and shifts, and **Get more involved with Census** has optional links. Those links need the internet; at the Lab the app offers to email them to you.
`,
      },
    ],
    related: ["home.shifts", "shifts.add", "account.profile"],
  },
  {
    id: "home.shifts",
    title: "Your shifts on the checklist",
    task: TASK,
    screens: ["/", INFO],
    who: "signed-in",
    blocks: [
      {
        id: "list",
        md: `
Open the item **View my current shifts**. Each shift shows its **Position**, date and time. A shift with a line through it and **CANCELED** will not happen.

- **Add shift**: opens [Shifts](/shifts) to pick another ([how to add one](help:shifts.add)).
- **•••** then **View volunteers**: opens that shift's page, with everyone on it.
- **•••** then **Remove shift**: takes it off the schedule, after you confirm ([how](help:shifts.remove)). Greyed out once the shift is over.
`,
      },
      {
        id: "check-in",
        when: "on-playa",
        md: `
At the Lab and on the pink tablets each shift also has a **Check in** switch. It can be moved from 1 hour before the shift starts until 2 hours after it ends; turning it off asks you to confirm. [Checking in](help:shifts.check-in).
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
On another volunteer's page there is also **Admin review**: the speech bubble opens the review for that shift (pink when one is written).
`,
      },
    ],
    related: ["shifts.remove", "shifts.check-in"],
  },
  {
    id: "home.public",
    title: "The Census home page",
    task: TASK,
    screens: ["/", "/home"],
    who: "!signed-in | admin | content-editor",
    blocks: [
      {
        id: "what",
        md: `
The home page for people who are not signed in: what Census is, how to volunteer and the volunteer roles. On the Census network it is shorter.

- **Sign in to Census** (or **Sign in with passcode**): [how to sign in](help:account.sign-in).
- Links to Hive, Discord and other websites need the internet. At the Lab the app offers to email them to you.
`,
      },
    ],
    related: ["account.sign-in", "account.create"],
  },
];
