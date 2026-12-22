import { type IHelpTopic, TABLET_TASK } from "../types";

// The coordinator's tablet quick-reference card (from the 2026 cheat sheet):
// short, printed as one guide from /help. The full story is in the topics it
// links to.
const card = (
  name: string,
  title: string,
  md: string,
  who?: string
): IHelpTopic => ({
  id: `tablet.${name}`,
  title,
  task: TABLET_TASK,
  screens: ["/help"],
  who,
  blocks: [{ id: "card", md }],
});

const LEADS = "lead | admin";

export const TABLET_TOPICS: IHelpTopic[] = [
  card(
    "wifi",
    "Census Wi-Fi",
    `
- **Wi-Fi, not internet**: the pink tablets connect to the Census Lab's own Wi-Fi so the app can reach the Census server on playa. It has no internet.
- **Ignore internet warnings**: Android or Chrome may say **No internet**, **Connected without internet** or **Offline**. If the app opens and pages change, it is working: stay on that network.
- **If the app will not load**: check that Wi-Fi is on and the tablet is on the **Census Tablets** network. Then ask a Lab Host, a Census Shift Lead or a Census tech.
`
  ),
  card(
    "training",
    "Training",
    `
- **No internet needed**: the courses are inside the app. Sign in first, so yours is counted.
- **Find yours**: your checklist on **Home** shows which courses you need and which are done. **Training** in the menu (☰) lists them all.
`
  ),
  card(
    "account",
    "Your account",
    `
- **New volunteer**: tap **Sign in** (top right), then **Create account**.
- **Your passcode**: 4 digits. It may be written on the sticker on the back of your Census name badge.
- **Sign in**: tap **Sign in** (top right), tap **Volunteer**, type the first letters of your name, tap your name, type your passcode, and tap **Sign in**.
- **Do not save the passcode**: the tablets are shared. If Chrome offers to save it, say no.
- **Behavioral Standards**: everyone signs before their first shift. Until you do, a red hand shows on your name badge.
`
  ),
  card(
    "schedule",
    "Your shifts",
    `
- **See them**: open **Home**, then the checklist item **View my current shifts**.
- **Add one**: open [Shifts](/shifts), tap a shift, tap **Add this shift**, choose a position, and tap **Add this shift** again ([more](help:shifts.add)).
- **Check in**: turn on the **Check in** switch on your shift, from 1 hour before it starts until 2 hours after it ends.
- **Remove one**: **•••** beside the shift, **Remove shift**, then confirm. For a critical position you tick a box, and the volunteer coordinators are told.
- **Change position**: remove yourself, then add the shift again in the new position.
`
  ),
  card(
    "leaving",
    "Leaving safely",
    `
- **Always sign out**: your initials (top right), then **Sign out**. If you stay signed in, the next person sees your information.
- **5 minutes**: a pink tablet left untouched signs you out by itself.
- **Give it back**: take a portable tablet straight to a Lab Host or Shift Lead.
`
  ),
  card(
    "custody",
    "Shift Leads and Lab Hosts: the tablets",
    `
- **Keep them safe**: never leave a tablet unattended. Keep it in your hands or stored in the Data Entry Office. Volunteers donated them.
- **Collect**: from the desk on the right inside the Data Entry Office. Before your shift, check they are on and charged.
- **Return**: put them back on the charging station as soon as you are done.
`,
    LEADS
  ),
  card(
    "roster",
    "Shift Leads and Lab Hosts: who is on a shift",
    `
- **Open the shift**: menu (☰), **Shifts**, then tap the shift.
- **Check someone in**: turn on **Check in** beside their name. The shift's leads can do this at any time.
- **Add someone**: tap **Add volunteer**, choose the name and the position, then tap **Add volunteer**. Read the name before you tap.
- **Remove someone**: **•••** beside their name, **Remove volunteer**, then confirm.
- **Warnings**: an orange message is an early warning. If a red message appears, nothing was saved. Admins can add past most warnings.
`,
    LEADS
  ),
  card(
    "reviews",
    "Shift Leads and Lab Hosts: shift reviews",
    `
- **When**: at the end of every shift.
- **Open it**: tap the speech bubble in the **Review** column beside their name. Grey means no review yet.
- **Rating**: it starts at **Meets expectations**. Say something specific about people who did well. For **Not a good fit**, note what happened.
- **Sensitive things**: do not type them here. Write only whom to ask.
- **Save**: tap **Update review**. The bubble turns pink.
`,
    "lead | admin | shift:review"
  ),
  {
    id: "tablet.helping",
    title: "Helping someone with their account",
    task: TABLET_TASK,
    screens: ["/help"],
    who: "perm:volunteer_passcode:reset | admin",
    blocks: [
      {
        id: "card",
        md: `
- **Forgotten passcode**: menu (☰), **Reset passcode**, find them, check the name and email with them, tap **Reset**, and hand them the tablet to type a new 4-digit passcode twice. Nobody can see the old one.
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
- **Find an account**: menu (☰), **Volunteers**, then the magnifying glass. Search by playa name or default world name.
- **Notes**: on their page, under **Admin**, type in **Notes** and tap **Update notes**. Use it for changes on playa, such as a travel delay.
`,
      },
    ],
  },
  card(
    "fallback",
    "If something is down",
    `
- **The Census Master Binder**: in the Data Entry Office, with printed shift schedules. Volunteers can find their names there and check in on paper.
- **Trouble with a tablet or the app**: ask a Lab Host, a Shift Lead or a Census tech.
`
  ),
];
