import type { IHelpTopic } from "../types";

const TASK = "Signing in and your account";

export const ACCOUNT_TOPICS: IHelpTopic[] = [
  {
    id: "account.sign-in",
    title: "Sign in and sign out",
    task: TASK,
    screens: ["/sign-in"],
    blocks: [
      {
        id: "pink-tablet",
        when: "pink-tablet",
        md: `
### On a pink tablet
1. Tap **Volunteer** and type the first letters of your playa name or default world name. Tap your name.
2. Type your **Passcode**, your 4 digits. They may also be written on a sticker on the back of your Census name badge. The eye shows what you typed.
3. Tap **Sign in**.

If the tablet offers to save your passcode, say no: the next person uses the same tablet.

**Name / passcode combination is incorrect**: check that you picked your own name, then try again. If it still fails, ask someone at the Lab who has **Reset passcode** in their menu.

No account yet? Tap **Create account** ([how to create one](help:account.create)).
`,
      },
      {
        id: "online",
        when: "!pink-tablet & okta",
        md: `
### On your own phone or computer
Tap **Sign in to Census**. You sign in with your Burning Man account (your Burner Profile) and come back here. This needs the internet.

No account yet? Signing in this way makes one. If you made your account yourself on a Census tablet, your old passcode is removed the first time you sign in this way: set a new one from your checklist (**Set passcode**) before you use a tablet again.
`,
      },
      {
        id: "out",
        md: `
### Signing out
Tap your initials (top right), then **Sign out**. Always do this on a shared tablet. A pink tablet also signs you out after 5 minutes without a touch.
`,
      },
    ],
    related: ["account.create", "general.getting-around"],
  },
  {
    id: "account.create",
    title: "Create an account",
    task: TASK,
    screens: ["/volunteers/account/create"],
    blocks: [
      {
        id: "where",
        md: `
### Where accounts are made
New passcode accounts are made on a Census tablet. Where this screen shows no form, use **Sign in with Burner Profile** instead: signing in that way makes your account.
`,
      },
      {
        id: "before",
        when: "pink-tablet",
        md: `
**Volunteered before?** You already have an account. Tap **Cancel** and [sign in](help:account.sign-in). Each email address can have only one account.
`,
      },
      {
        id: "fields",
        when: "pink-tablet",
        md: `
### What to fill in
Everything with a * is required.

- **Playa / preferred name** *: the name people call you. Others see it on shift lists.
- **Default world name** *: your name outside Black Rock City. Others see it next to your playa name.
- **Email** *: where Census sends shift details.
- **Location** (optional): how to find you on playa, for example your camp and street corner.
- **Passcode / PIN** *: 4 digits of your choice. You sign in with it on the tablets. Do not reuse a code from your bank or phone.
- **Confirm passcode / PIN** *: the same 4 digits again.
`,
      },
      {
        id: "steps",
        when: "pink-tablet",
        md: `
### Steps
1. Fill in the fields.
2. Tap **Create account** at the bottom. The account is made at once. **Cancel** goes back to the sign-in screen and makes nothing.
3. Wait for **Account for … has been created**.
4. If the sign-in screen comes up, sign in with your name and the passcode you just chose.

The first time you sign in on a pink tablet or the Census network you are asked to [sign the Behavioral Standards](help:account.behavioral-standards).
`,
      },
      {
        id: "problems",
        when: "pink-tablet",
        md: `
### If it does not work
- **An account with this email already exists. Try signing in instead.** Tap **Cancel** and sign in.
- A red line under a box: fill that box in. The passcode must be exactly 4 digits, typed the same way twice.
`,
      },
    ],
    related: ["account.sign-in", "account.behavioral-standards"],
  },
  {
    id: "account.behavioral-standards",
    title: "Sign the Behavioral Standards",
    task: TASK,
    screens: ["/roles/behavioral-standards/[shiftboardId]"],
    blocks: [
      {
        id: "what",
        md: `
The **Behavioral Standards Agreement** is what every Census volunteer agrees to before a first shift. You sign it once, on this screen.

On a pink tablet or the Census network you are brought here until you have signed. You cannot use the rest of the app first, and adding a shift for yourself needs it.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. Check that the name in your initials (top right) is you. The signature goes on the signed-in account.
2. Read the agreement to the end.
3. Under **Acknowledgement**, tick the box. **Sign agreement** stays grey until you do.
4. Tap **Sign agreement**. It is saved at once and your checklist opens.

Everyone signs before their first shift. Until you do, a red hand shows on your name badge.
`,
      },
      {
        id: "decline",
        md: `
> **Decline agreement** records that you declined and **signs you out**. To sign later, sign in again.

If a question appears first, **Decline and sign out** does the same, and **Cancel** keeps you on the page with nothing changed.

**Already signed?** There is nothing to do here. If **Decline agreement** is still shown, leave it alone: it takes your signature off.
`,
      },
    ],
    related: ["account.sign-in"],
  },
  {
    id: "account.profile",
    title: "My profile",
    task: TASK,
    screens: ["dialog:profile", "/volunteers/[shiftboardId]/account"],
    who: "signed-in",
    blocks: [
      {
        id: "whose",
        md: `
**My profile is always your own**, whoever's page is underneath it. To see somebody else's details you open their page from **Volunteers** or a shift list, and it carries their name.

Get here from your initials (top right), then **My profile**. It opens over the screen you were on: the **X** puts you back.
`,
      },
      {
        id: "details",
        md: `
### What you see
- **Playa Name**, **Default World Name**, **Email**: what Census holds. You cannot type over them here.
- To change them, edit your Burner Profile (**Visit your Burner Profile**) and then sign in on your own phone or computer. That site needs the internet; at the Lab the app offers to email you the link instead.
`,
      },
      {
        id: "passcode",
        md: `
### Passcode
The 4 digits for signing in on the Census tablets, and nothing else.

- **Reveal passcode** shows it, drawn like the sticker on your badge. Check nobody is looking over your shoulder; hide it again when done.
- **Update passcode** changes it: [how](help:account.passcode).
`,
      },
    ],
    related: ["account.passcode", "account.settings"],
  },
  {
    id: "account.passcode",
    title: "Change or reset a passcode",
    task: TASK,
    screens: ["dialog:update-passcode"],
    who: "signed-in",
    blocks: [
      {
        id: "whose",
        md: `
The window says whose passcode it is: **Enter a new passcode for …**. Read that name first.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. Type 4 digits in **Passcode / PIN**.
2. Type them again in **Confirm passcode / PIN**.
3. Tap **Update passcode**. The new one works at once and the old one stops working.

**Cancel** or the **X** changes nothing.
`,
      },
      {
        id: "resetting",
        when: "perm:volunteer_passcode:reset | admin",
        md: `
### When you reset someone else's
Check it is really them first. Hand them the device so they type the new passcode themselves.
`,
      },
    ],
    related: ["account.sign-in"],
  },
  {
    id: "account.settings",
    title: "App settings",
    task: TASK,
    screens: ["dialog:settings"],
    who: "signed-in",
    blocks: [
      {
        id: "email",
        md: `
Your initials (top right), then **App settings**. These are your own settings.

### Receive emails from Census
- Ticked: Census sends you its automatic emails. Unticked: it does not.
- It saves as soon as you tap it. Tap again to turn it back on. Your shifts are not affected.

**These stop when it is unticked**:

- the emails and calendar entries about your shifts: one you were given, dropped or were removed from, one that was canceled, moved or brought back, and the lead shifts scheduled for you
- form invitations, and the email about a decision on a form you filled in
- content calendar reminders, if items there are yours

Shift emails skipped meanwhile are not sent later.

**These still arrive**: your Setup Access Pass if Census emails it to you, a link you ask a Lab tablet to email you, messages people write to you, reminders sent to shift leads, and mailing lists you joined yourself.

Every shift email also ends with an unsubscribe link: after you sign in it unticks this box for you.
`,
      },
    ],
    related: ["account.profile"],
  },
  {
    id: "account.passcode-reset",
    title: "Reset a volunteer's passcode",
    task: TASK,
    screens: ["/passcode-reset"],
    who: "perm:volunteer_passcode:reset | admin",
    blocks: [
      {
        id: "steps",
        md: `
For a volunteer who cannot sign in. Open the menu (☰), then **Reset passcode**.

1. Type at least 2 letters in **Playa name or default world name**.
2. Find them in the list. Check the name and the email under it with the person in front of you. **No one found.** means try another spelling.
3. Tap **Reset** beside their name. A window opens with their name in it.
4. Hand them the device. They type a new 4-digit passcode twice and tap **Update passcode** ([field by field](help:account.passcode)).

They can sign in with it at once. Nothing else about their account changes.
`,
      },
    ],
    related: ["account.passcode"],
  },
];
