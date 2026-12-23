import type { IHelpTopic } from "../types";

const TASK = "Getting around";

export const GENERAL_TOPICS: IHelpTopic[] = [
  {
    id: "general.getting-around",
    title: "Finding your way around",
    task: TASK,
    screens: ["/help"],
    blocks: [
      {
        id: "bar",
        md: `
The dark bar at the top is on every screen.

- **☰** (top left): the menu. It has **Home**, **Shifts**, **Training**, **Reports**, **Help**, **Contact** and more, depending on who you are.
- **?** (top right): help for the screen you are on. Windows that open over a screen have their own **?** next to the **X**.
`,
      },
      {
        id: "signed-in",
        when: "signed-in",
        md: `
- **Your initials** (top right): [My profile](#profile), **My shifts**, [App settings](#settings) and **Sign out**.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
- **Sign in** (top right): see [how to sign in](help:account.sign-in).
`,
      },
      {
        id: "help",
        md: `
### Using help
Help opens over your screen. Closing it (the **X**, **Close help** or the Esc key) leaves everything as you had it.

A link in help either explains something, without leaving your screen, or opens another screen. If you have typed or picked something that is not saved, you are asked before you leave. **Back to where you were** (bottom left) brings you back.

Help never saves, adds or removes anything.
`,
      },
    ],
  },
  {
    id: "general.wifi",
    title: "Census Wi-Fi on the pink tablets",
    task: TASK,
    screens: ["/help"],
    who: "on-playa",
    blocks: [
      {
        id: "wifi",
        md: `
The pink tablets connect to the Census Lab's own Wi-Fi so the app can reach the Census server on playa. **That Wi-Fi has no internet.**

Android or Chrome may say **No internet**, **Connected without internet** or **Offline**. If the app opens and pages change, it is working: stay on that network.

### If the app does not load
1. Check that Wi-Fi is on and the tablet is on the **Census Tablets** network.
2. Still nothing? Ask a Lab Host, a Census Shift Lead or a Census tech.
`,
      },
    ],
    related: ["general.fallback"],
  },
  {
    id: "general.shared-tablet",
    title: "Leaving a shared tablet safely",
    task: TASK,
    screens: ["/help"],
    who: "pink-tablet | on-playa",
    blocks: [
      {
        id: "leave",
        md: `
Many volunteers share the tablets.

- **Always sign out** when you finish: your initials (top right), then **Sign out**. If you stay signed in, the next person sees your information.
- Left untouched for 5 minutes, a pink tablet signs you out by itself.
- Take portable tablets straight back to a Lab Host or Shift Lead.
`,
      },
    ],
    related: ["account.sign-in"],
  },
  {
    id: "general.tablet-care",
    title: "Looking after the tablets (Shift Leads and Lab Hosts)",
    task: TASK,
    screens: ["/help"],
    who: "lead | admin",
    blocks: [
      {
        id: "custody",
        md: `
- Never leave a tablet unattended: keep it in your hands or stored in the Data Entry Office. Volunteers donated them.
- Collect tablets from the desk on the right inside the Data Entry Office. Before your shift, check they are on and charged.
- Put them back on the charging station as soon as you are done.
`,
      },
    ],
  },
  {
    id: "general.fallback",
    title: "When the app or the network is down",
    task: TASK,
    screens: ["/help"],
    blocks: [
      {
        id: "binder",
        when: "on-playa",
        md: `
The **Census Master Binder** in the Data Entry Office has printed shift schedules. Volunteers can find their names there and be checked in on paper.
`,
      },
      {
        id: "who",
        md: `
For trouble with the app or a tablet, ask a Lab Host or Shift Lead, or write to the Census tech team from the [Contact](/contact) page (that needs the internet).
`,
      },
    ],
  },
];
