// Written by scripts/help-copy.ts; editing by hand is fine too.
import type { IHelpTopic } from "../types";

export const PUBLIC_TOPICS: IHelpTopic[] = [
  {
    id: "general.menu",
    screens: ["menu: ☰ general", "/help"],
    task: "Getting around",
    title: "The main menu (☰)",
    related: [
      "general.account-menu",
      "general.footer",
      "general.getting-around",
      "admin.menu",
    ],
    blocks: [
      {
        id: "open",
        md: `
**☰** is at the top left of every screen. It opens the list of places you can go. Opening it changes nothing.

1. Tap **☰**.
2. Tap where you want to go. The menu closes and that screen opens. The screen you are on is shaded in the list.
3. To close the menu without going anywhere, tap outside it.

Everyone has these:
- [Home](/): the first screen.
- [Training](/training): the courses.
- [Reports](/reports): published Census reports. See [reading a report](help:public.reports).
- [Help](/help): every help topic you can read.
- [Contact](/contact): send Census a message. See [the contact form](help:public.contact).

What else you see depends on whether you are signed in, where you are and what you do for Census.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
At the bottom of the menu is **Sign in**. See [how to sign in](help:account.sign-in).
`,
      },
      {
        id: "signed-out-away",
        when: "!signed-in & !on-playa",
        md: `
**Shifts** is not in the menu until you sign in.
`,
      },
      {
        id: "signed-out-playa",
        when: "!signed-in & on-playa",
        md: `
[Shifts](/shifts) is in the menu, so you can look at what is open before you sign in.
`,
      },
      {
        id: "signed-in",
        when: "signed-in",
        md: `
- [Shifts](/shifts): all shifts, with the ones you are signed up for marked.

At the bottom of the menu are your playa name, your default world name and **Sign out**. See [signing out](help:general.account-menu).
`,
      },
      {
        id: "photos",
        when: "signed-in & !on-playa",
        md: `
- [Photos](/photos): add your photos and see the ones Census has approved.
`,
      },
      {
        id: "lead",
        when: "signed-in & lead-round & !on-playa",
        md: `
- [Lead shifts](/lead-shifts): for people invited to lead shifts, drivers, and the people who schedule them.
`,
      },
      {
        id: "on-playa",
        when: "signed-in & on-playa",
        md: `
**Photos** and **Lead shifts** are not in the menu on playa or on a Census tablet.

If you have not yet signed the Behavioral Standards, Census takes you to that page first, whatever you tap. See [how to sign them](help:account.behavioral-standards).
`,
      },
      {
        id: "extra",
        when: "admin | perm:shift_setup:update | form-results | content-editor | form-editor | perm:entry:key | perm:entry:lead | perm:entry:view | perm:entry:export | perm:volunteer_passcode:reset",
        md: `
You also have extra entries under the everyday ones. See [the extra parts of the menu](help:admin.menu).
`,
      },
      {
        id: "back",
        md: `
How you get back here: **☰** is at the top of every screen.
`,
      },
    ],
  },
  {
    id: "general.account-menu",
    screens: ["menu: account (initials)", "/help"],
    task: "Getting around",
    title: "Your initials menu, and signing out",
    related: [
      "general.menu",
      "account.profile",
      "account.settings",
      "account.sign-in",
    ],
    blocks: [
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
You are not signed in, so the top right shows **Sign in** instead of initials. Tap it to open [Sign in](/sign-in). See [how to sign in](help:account.sign-in).
`,
      },
      {
        id: "menu",
        when: "signed-in",
        md: `
The circle at the top right shows your initial. It is the first letter of your playa name, or your default world initials if you have no playa name. It opens your own things:

- [My profile](#profile): your details, in a window over the screen you are on.
- **My shifts**: opens [Shifts](/shifts), where your sign-ups are marked.
- [App settings](#settings): your settings, in a window over the screen you are on.
- **Sign out**.

To use it: tap your initials, then tap an entry. Tap outside the menu to close it. In a window, the **X** closes it and the **?** next to the X shows help for that window.
`,
      },
      {
        id: "sign-out",
        when: "signed-in",
        md: `
### Sign out
1. Tap your initials (top right).
2. Tap **Sign out**. **Sign out** is also at the bottom of the **☰** menu.

It happens at once, without asking. You see a message with your playa name and default world name followed by "has signed out", and the sign-in screen opens.

- Only this device is signed out. Your phone or computer stays signed in if you signed out of a tablet.
- Your shifts and everything you saved stay as they are.
- Anything you typed and did not save is lost.
- The filters on **Shifts** go back to normal.
`,
      },
      {
        id: "pink-tablet",
        when: "signed-in & pink-tablet",
        md: `
### On a shared pink tablet
> Sign out every time you finish, before you hand the tablet over. If you do not, the next person can see and change your things.

See also [leaving a shared tablet safely](help:general.shared-tablet).

After you sign out, the next person cannot open your profile, your account page, your settings or your photos, and **Shifts** no longer marks your sign-ups. Opening one of your pages asks for a sign-in.

Shift lists stay on the screen for the next person, including who is signed up for each shift.

A pink tablet signs you out by itself after 5 minutes without being touched. Do not rely on it: sign out yourself.
`,
      },
      {
        id: "other-device",
        when: "signed-in & !pink-tablet",
        md: `
On a shared computer or someone else's phone, sign out when you finish. A device that is not a Census tablet can stay signed in for a day or more.
`,
      },
      {
        id: "back",
        md: `
How you get back here: your initials, or **Sign in**, are at the top right of every screen.
`,
      },
    ],
  },
  {
    id: "general.footer",
    screens: ["panel: footer", "/help"],
    task: "Getting around",
    title: "The bottom of the screen",
    related: ["general.menu"],
    blocks: [
      {
        id: "links",
        md: `
The bottom of the screen has **Quick links**: the same everyday places as the [☰ menu](help:general.menu), so you do not have to scroll back up. Tap one to open it. There is no sign-in or sign-out down here.

Under the links are the year, the Black Rock City Census name (**BRC Census**) and the version of the app, a short code made of numbers and letters. If you report a problem, include that code.
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
The footer also has **Admin** and **Admin setup** columns with the same links as those parts of the ☰ menu.
`,
      },
      {
        id: "logo",
        when: "signed-in",
        md: `
The Census logo at the bottom right is also a button. It opens the [shared drawing board](help:public.doodle).
`,
      },
      {
        id: "logo-out",
        when: "!signed-in",
        md: `
The Census logo at the bottom right leads to a drawing board that needs a sign-in. Tapping it takes you to the sign-in screen.
`,
      },
      {
        id: "back",
        md: `
How you get back here: scroll to the bottom of any screen.
`,
      },
    ],
  },
  {
    id: "general.back",
    screens: ["panel: Back to where you were", "/help"],
    task: "Getting around",
    title: "Back to where you were",
    related: ["general.menu"],
    blocks: [
      {
        id: "what",
        md: `
When a link in help takes you to another screen, a **Back to where you were** button appears at the bottom left. It returns you to the screen you were reading help on.

1. Tap **Back to where you were**. You return to that screen.
2. Or tap the small **X** beside it to remove the button and stay where you are.

- It goes away by itself once you are back on that screen, however you got there.
- Signing out removes it, so the next person on a shared device is not offered your place.
- It does not bring back open windows, or anything you typed and had not saved.
- It never saves, adds or removes anything.
- A help link that only opens another help topic, or opens **My profile** or **App settings** over your screen, does not need it: close the window and you are where you were.

If you do not see it, use your browser's Back button or the [☰ menu](help:general.menu).

How you get back here: follow any link in help that opens another screen.
`,
      },
    ],
  },
  {
    id: "general.read-only",
    screens: ["panel: read-only banner", "/help"],
    task: "Getting around",
    title: "The read-only banner: changes are paused",
    related: ["general.help-not-loaded"],
    blocks: [
      {
        id: "what",
        md: `
A yellow banner under the top bar means Census is in read-only mode: you can look, but changes are not being saved. It usually says:

**Census is in read-only mode right now — you can sign in and view your schedule, but changes are paused.**

The people running Census can word it differently. You cannot close it. It goes away when changes are turned back on.

- You can still sign in, sign out and read.
- Saving is refused, for example signing up for or removing a shift, changing your details, sending the contact form or adding a photo. You see the same message as an error.

### What to do
1. Do not keep tapping. Nothing is queued: what you try now is not done later.
2. Note what you wanted to change.
3. Reload the page later. When the banner is gone, do it again.
`,
      },
      {
        id: "on-playa",
        when: "on-playa",
        md: `
If it cannot wait, for example you need to get off a shift that starts soon, tell a Lab Host or Shift Lead.
`,
      },
      {
        id: "back",
        md: `
How you get back here: the banner is on every screen while it is on.
`,
      },
    ],
  },
  {
    id: "general.help-not-loaded",
    screens: ["state: help did not load", "/help"],
    task: "Getting around",
    title: "When help will not load",
    related: ["general.wifi", "general.fallback"],
    blocks: [
      {
        id: "what",
        md: `
Help is fetched from Census each time, so it needs a connection to Census. If it cannot be fetched you see:

**Help did not load. Check that this device is still connected to Census.**

1. Check that the device is still connected.
2. Tap **Retry**.
3. If it still fails, tap **Close help**. The screen under it is exactly as you left it. Nothing is lost.

While it is loading you see a spinning circle.

**There is no help here for your account.** is a different message: help loaded, and there is nothing on this screen for you. Tap **All help topics** to see what you can read.
`,
      },
      {
        id: "on-playa",
        when: "on-playa",
        md: `
On a Lab tablet, check [the Wi-Fi](help:general.wifi). If the whole app has stopped answering, ask a Lab Host or Shift Lead.
`,
      },
      {
        id: "back",
        md: `
How you get back here: tap **?** at the top of any screen, or open [Help](/help).
`,
      },
    ],
  },
  {
    id: "general.tables",
    screens: ["panel: table toolbar", "/help"],
    task: "Getting around",
    title: "Lists and tables: search, filter, sort and pages",
    who: "signed-in | on-playa",
    related: ["general.row-menu"],
    blocks: [
      {
        id: "what",
        md: `
Most lists in Census are tables that work the same way. Nothing you do with these controls changes any record. They only change what you see, and they are forgotten when you leave the screen.

Which controls a table has depends on the table. The list of positions on a shift can only be sorted. There is no button to download, export or print these tables, and none to choose columns.

### Search
1. Tap the magnifying glass (**Search**) at the top right of the table.
2. Type part of a name or word. The rows narrow as you type, in any column that can be searched. Capital letters do not matter.
3. Close the search box with its **X** to see every row again.

### Filter
1. Tap **Filter Table** (top right of the table). A box titled **FILTERS** opens.
2. Open a list in the box and tick one or more values. A row is shown if it matches.
3. Close the box. The values you picked show above the table; tap the **X** on one to remove it.
4. To remove them all, open the box again and tap **Reset all filters**.

### Sort
- Tap a column heading to sort by it. Tap again to reverse the order.
- On many columns a third tap returns to the original order.
- Some columns cannot be sorted.

### Pages
At the bottom:
- **Rows per page:** 10, 15 or 100. It starts at 100.
- A count such as "1-100 of 250": the rows you are looking at, out of all of them.
- The arrows **Previous Page** and **Next Page**.

If you expect a name and do not see it, check for a second page, a filter and a search you left on.

**Sorry, no matching records found** means no row matches your search and filters.
`,
      },
      {
        id: "desktop",
        when: "!phone",
        md: `
To make a column wider or narrower, drag the line between two headings.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
On a narrow screen each row becomes a card, with the column names beside the values. There are no column headings to tap, so you cannot sort, and you cannot resize columns. Use **Search** or **Filter Table** to find a row.
`,
      },
      {
        id: "back",
        md: `
How you get back here: tap **?** on a screen with a table, or open [Help](/help).
`,
      },
    ],
  },
  {
    id: "general.row-menu",
    screens: ["menu: ••• on a roster row", "/shifts/[timeId]/volunteers"],
    task: "Getting around",
    title: "The ••• menu on a row",
    who: "signed-in",
    related: ["shifts.remove", "general.tables"],
    blocks: [
      {
        id: "what",
        md: `
**•••** at the end of a row opens a short menu about that row. Tap an entry, or tap outside to close it. Opening the menu changes nothing. A row without **•••** has no menu for you.
`,
      },
      {
        id: "own",
        when: "!shift:remove-others",
        md: `
### Your own row on a shift
On a shift's page, only your own row has **•••**, and only while the shift has not ended.

- **Remove shift** takes you off this shift. A window asks you to confirm before anything changes. See [how to remove a shift](help:shifts.remove).
`,
      },
      {
        id: "others",
        when: "shift:remove-others",
        md: `
### Rows on a shift
The column is headed **Roster actions** and every row has **•••**.

- **Remove volunteer** takes that person off the shift. A window asks you to confirm first. Check the name in the window before you do: the shift changes for them, not for you. See [how to remove a shift](help:shifts.remove).

On your own row the entry is also called **Remove volunteer**.
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
- **View account** opens that person's own page. What you change there changes their record.
- On another person's page, the list under **View my current shifts** is their shifts, not yours. **Remove shift** there takes them off, including from a shift that has ended.
- For you, **Remove shift** in these lists is not grey once a shift has ended.
`,
      },
      {
        id: "mine",
        md: `
### In your list of shifts on your checklist
Under **View my current shifts**, open the list. Each shift has **•••**:
- **View volunteers** opens that shift's page.
- **Remove shift** takes you off it, after you confirm. It is grey when the shift has ended.
`,
      },
      {
        id: "admin-lists",
        when: "admin",
        md: `
### On the setup lists
- Roles: **View volunteers**, **Update role**, **Delete role**.
- The people in a role: **View account**, **Remove volunteer**.
- Dates: **Update date**, **Delete date**.
- Positions, Types and Categories: an update entry and a delete entry for that item.

Check the row's name in the window that opens before you confirm.
`,
      },
      {
        id: "setup-lists",
        when: "perm:shift_setup:update & !admin",
        md: `
On the Positions, Types and Categories lists, **•••** has an update entry and a delete entry for that item. Check the name in the window that opens before you confirm.
`,
      },
      {
        id: "back",
        md: `
How you get back here: tap **•••** on a row again. After **View volunteers** or **View account**, use your browser's Back button.
`,
      },
    ],
  },
  {
    id: "general.shift-filters",
    screens: ["panel: Shifts filters", "/shifts"],
    task: "Shifts",
    title: "Filtering the Shifts screen",
    who: "signed-in | on-playa",
    related: ["shifts.browse", "shifts.detail"],
    blocks: [
      {
        id: "what",
        md: `
The filters narrow the list on [Shifts](/shifts) so you can find a shift. They change only what you see. Nobody is signed up or removed by filtering.

### Open and close the panel
1. Tap the funnel (**Filter**) at the top right of the list.
2. Tap it again, or tap the **X** (**Close filters**), to close the panel. Your choices stay on.

### The filters
Each list lets you tick more than one value. **Select all** ticks them all, or clears them all if they already are. A list with nothing ticked shows **All** and hides nothing.

- **Timeline**: **Present / Future** (on to begin with) or **Past**. Past means a day before today.
- **Type**: the kinds of shift in the list.
- **Date**: the named days in the list.
- **Availability**: **Open** or **Full**.

Each value you have on also shows as a small tag above the list. Tap the **X** on a tag to remove it. **Reset all filters** puts everything back to how it started.

### What the colors mean
The key above the list shows them.
`,
      },
      {
        id: "signed-in",
        when: "signed-in",
        md: `
- Green, **You're signed up**: your shifts.
- Pink, **You can sign up**.
- Grey, **Unavailable**.

**My Shifts** (a switch in the panel) shows only your own shifts.

**Type** and **Availability** never hide a shift you are signed up for. **Date** can. When a date is picked and you have shifts, a **My Shifts** section appears under the list with all your shifts for the time you chose in **Timeline**. If there are none it says **You have no shifts in this time range.** and offers **Browse and sign up for shifts**.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
- Pink, **Open**.
- Grey, **Unavailable**.

There is no **My Shifts** switch until you sign in.
`,
      },
      {
        id: "empty",
        md: `
### If the list is empty
**No shifts match your filters.** Tap **Reset all filters**. Remember that past shifts stay hidden until you pick **Past**.

Your filters are kept while this browser tab stays open, even if you visit other screens. Signing out clears them.

How you get back here: open [Shifts](/shifts) from the ☰ menu.
`,
      },
    ],
  },
  {
    id: "general.email-link",
    screens: ["dialog:offline-link", "/help"],
    task: "Reports, photos and contact",
    title: '"These tablets have no internet": email me this link',
    who: "on-playa",
    related: ["general.wifi", "account.profile"],
    blocks: [
      {
        id: "what",
        md: `
The Lab tablets and the on-playa system have no internet, so a link to an outside website cannot open. Tapping such a link opens a window titled **These tablets have no internet**.

It shows the name of the link and its full web address, so you can also just copy the address down: **Prefer to type it in later? The address above is all you need.**

- **Close**: closes the window. Nothing is sent.
- **Email this link to me**: asks Census to send you the address.
`,
      },
      {
        id: "send",
        when: "signed-in",
        md: `
The email goes to the address on the account that is **signed in now**. You cannot type a different one. On a shared tablet, check that it is you (your initials, top right).

1. Tap the link.
2. Tap **Email this link to me**. The button goes grey while it sends the request.
3. You see **Sent! We'll email you** (the link's name) **when the tablets are back online.** The window closes.

The email does not arrive right away. It waits until Census has internet again. It is sent even if you have turned Census emails off, because you asked for it.

### If something goes wrong
- **We don't have an email on file for you. Type the address above to visit it later.** Write the address down. Your account's email comes from your Burner Profile: see [My profile](help:account.profile).
- **Couldn't send the email — please try again**, or another error: close the window and try again, or write the address down.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
You are not signed in, so Census does not know where to send it. **Email this link to me** shows the error **Authentication required**. Write the address down, or [sign in](/sign-in) and tap the link again.
`,
      },
      {
        id: "back",
        md: `
How you get back here: tap the link again.
`,
      },
    ],
  },
  {
    id: "public.contact",
    screens: ["/contact"],
    task: "Reports, photos and contact",
    title: "Contact Census",
    related: ["general.menu"],
    blocks: [
      {
        id: "what",
        md: `
[Contact](/contact) sends a message to the people who run Census. Anyone can use it, signed in or not. It is headed **Off-playa contact form**.
`,
      },
      {
        id: "fields",
        md: `
### The fields
All four are needed.

- **Name**: who you are. Example: Dusty.
- **Email**: where the answer should go. Type it carefully: a reply cannot reach you at a wrong address.
- **To**: who it is for. It starts on **Volunteer Coordinator**.
- **Message**: what you want to say, up to 5,000 characters. Say which screen, shift or course you mean.

The choices under **To**:
- **App Help/Feedback**: something in this app is broken, confusing or could be better.
- **Census Manager**: the Census Manager.
- **Data Nerds**: questions about Census data.
- **Volunteer Coordinator**: shifts, signing up and volunteering.
`,
      },
      {
        id: "signed-in",
        when: "signed-in",
        md: `
**Name** and **Email** are filled in from your account. You can change them for this message. That does not change your account.
`,
      },
      {
        id: "send",
        md: `
### Send a message
1. Fill in **Name** and **Email**.
2. Pick **To**.
3. Write your **Message**.
4. Tap **Send message**. The button shows a spinning circle while it sends.
5. You see **Message from** (your name) **at** (your email) **has been recorded**, and the form is emptied for another message.

### Who receives it
- It is saved in Census.
- It is emailed to the people who handle the choice you made under **To**, with a copy to the Volunteer Coordinators. It says a reply is wanted, and a reply goes to the email you typed.
- A copy, with your name and email, is also posted in a private chat used by the Census team.

You do not get a copy yourself, and you cannot take a message back or edit it after sending. To correct something, send another message.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **Name is required**, **Email is required** or **Message is required**: fill that box. Spaces alone do not count. Your browser may show its own note instead, for example about a missing "@".
- A red message after **Send message**: the message was not accepted. What you typed is still there. Close the red message and try again later.
- **We have your recent messages. Please try again in an hour.**: several messages were sent in a short time. Wait an hour.
- If you have started typing and tap a link to another screen, Census asks **You have unsaved changes. Leave this page and lose them?** **Cancel** keeps you on the form. Your browser's Back button may leave without asking.
`,
      },
      {
        id: "on-playa",
        when: "on-playa",
        md: `
On playa the message is saved at once and the email is sent when Census has internet again. Do not expect a quick answer. For anything urgent, tell a Lab Host or Shift Lead.
`,
      },
      {
        id: "back",
        md: `
How you get back here: **☰**, then **Contact**. Contact is also in the links at the bottom of each screen.
`,
      },
    ],
  },
  {
    id: "public.reports",
    screens: ["/reports"],
    task: "Reports, photos and contact",
    title: "Census reports",
    related: ["public.report-viewer"],
    blocks: [
      {
        id: "what",
        md: `
[Reports](/reports) lists published Black Rock City Census reports. Anyone can read them, signed in or not. Reading changes nothing.

The newest are at the top. Each line is one report:
- **Population Report** for 2025, 2024 and 2023.
- **Population Analysis** for 2013-2022 together, and for 2019, 2018, 2017 and 2016.
- **Summary Report** for 2017 and **Annual Report** for 2015.
- **Weighted Results** for 2016 down to 2012.
- **After Burn Report** for 2011 down to 2005, and 2001.

### Read one
1. Tap the report. It opens over the screen. See [the report window](help:public.report-viewer).
2. Scroll to read.
3. Tap the **X** at the top to return to the list.

The reports are part of the app, so they also open where there is no internet.
`,
      },
      {
        id: "away",
        when: "!on-playa",
        md: `
Under the list: **Looking for older reports? Visit the Census Report Archive.** **Census Report Archive** opens another website in a new tab. It needs the internet.
`,
      },
      {
        id: "back",
        md: `
How you get back here: **☰**, then **Reports**.
`,
      },
    ],
  },
  {
    id: "public.report-viewer",
    screens: ["dialog:report"],
    task: "Reports, photos and contact",
    title: "The report window",
    related: ["public.reports"],
    blocks: [
      {
        id: "what",
        md: `
One report, filling the screen. The bar at the top has:
- **X** (**Close report**): back to the list of reports.
- The name of the report.

The report is below. Scroll inside it to read. Any links or charts inside the report belong to the report. A link to another website needs the internet.

Close it with the **X**, not your browser's Back button: Back may take you off the **Reports** screen altogether.

How you get back here: [Reports](/reports), then tap the report.
`,
      },
    ],
  },
  {
    id: "public.survey-reminders",
    screens: ["/census-survey-reminders"],
    task: "Reports, photos and contact",
    title: "Census survey reminders",
    related: ["public.contact"],
    blocks: [
      {
        id: "what",
        md: `
[Census survey reminders](/census-survey-reminders) adds a calendar reminder to your own phone or computer, so you remember to fill out the Black Rock City (BRC) Census survey after the event. Anyone can use it. No sign-in is needed, and Census does not ask who you are.

The reminders on this screen are for 2026.
`,
      },
      {
        id: "recommended",
        md: `
### The quickest way
1. Tap **Add the recommended reminders**. A small calendar file downloads.
2. Open it if your device does not open it by itself, and tap **Add** in your calendar app.

It holds three reminders: Tue Sep 8 (noon), Sun Sep 13 (3 PM) and Tue Oct 6 (noon).
`,
      },
      {
        id: "share",
        md: `
### Share it
**Share the Census reminder** opens your device's sharing choices. If it has none, the message and link are copied and you see **Link copied to clipboard**. If it cannot copy either, the address is shown so you can copy it yourself.
`,
      },
      {
        id: "pick",
        md: `
### Prefer to pick your own?
Each link adds one reminder:
- **Saturday night after the Man burns**: Sat Sep 5, 10:00 PM
- **Labor Day afternoon**: Mon Sep 7, 2:00 PM
- **Tuesday post-event**: Tue Sep 8, 12:00 PM
- **Friday afternoon**: Fri Sep 11, 4:00 PM
- **Sunday after decompression**: Sun Sep 13, 3:00 PM
- **Final October reminder**: Tue Oct 6, 12:00 PM

**Add every reminder (all six)** adds them all at once.
`,
      },
      {
        id: "qr",
        md: `
### Add a reminder offline (QR code)
Point a phone's camera at the square code to add a reminder, even with no internet. The survey link in it works once the phone is back online.

**Download QR (PNG)** saves the code as a picture. **Print-quality QR (SVG)** saves a version that stays sharp when printed large.
`,
      },
      {
        id: "problems",
        md: `
### Reminder didn't open?
- Look for the downloaded file in your Downloads or Files app and open it, or try a different calendar app.
- On a computer, open it with Apple Calendar, Google Calendar (import) or Outlook.

To remove or change a reminder, do it in your calendar app. Census cannot reach it.
`,
      },
      {
        id: "back",
        md: `
How you get back here: this screen is not in the menu. Use its link: [Census survey reminders](/census-survey-reminders).
`,
      },
    ],
  },
  {
    id: "public.doodle",
    screens: ["/doodle"],
    task: "Reports, photos and contact",
    title: "The shared drawing board",
    who: "signed-in",
    related: ["general.footer"],
    blocks: [
      {
        id: "what",
        md: `
A drawing board for fun. There is **one board for everybody**. What you draw, others can see, and you can see theirs. It has no record of who drew what.

Open it by tapping the Census logo at the bottom right of a screen.

- The white area: drag with a finger or mouse to draw a line.
- The colored circles: tap one to pick your color.
- **Clear**: erases the whole board.
`,
      },
      {
        id: "draw",
        md: `
### Draw
1. Tap a color.
2. Drag on the white area.
3. Lift your finger. The board is saved, and people who have it open see your line.

There is no eraser and no undo.

> **Clear** wipes the board for everyone at once. It does not ask first, and the drawing cannot be brought back.

> The board is saved at the size of the white area on your screen. If your screen is smaller than the one other people drew on, what does not fit is cut off for everyone when you save. A single touch is enough. Think twice before touching a board with drawings on it from a phone.

If you turn your device or resize the window, open the board again before you draw.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **Bad image**: the drawing was too large to save.
- **Well this is awkward...seems like something went wrong on our end :(**: **Please try refreshing the page**.
`,
      },
      {
        id: "back",
        md: `
How you get back here: tap the Census logo at the bottom right. It needs a sign-in. To leave the board, use **☰**.
`,
      },
    ],
  },
  {
    id: "public.photos",
    screens: ["/photos"],
    task: "Reports, photos and contact",
    title: "Photos: add yours and see the shared ones",
    who: "signed-in",
    related: ["public.photo"],
    blocks: [
      {
        id: "what",
        md: `
[Photos](/photos) is where volunteers give Census their photos. It needs a sign-in and an internet connection.

A photo you add is **Private**: only you and the photo curators can see it. When a curator approves it, every signed-in volunteer can see it. Your unedited original file stays with you and the curators.

Tabs at the top:
- **My photos** (opens first): the photos you added, and the box for adding more.
- **Shared**: the approved photos, from everyone.
`,
      },
      {
        id: "add-fields",
        md: `
### Add photos: the box on My photos
- **Year**: the year the photos are from. It starts on the last Burn. You can pick from the coming Burn back 25 years.
- **Credit**: the name shown under your photos. **My playa name** (to begin with), **My default world name** or **No credit**.
- **Tags**: words to find them by, separated by commas, for example gate, sunrise, crew. Optional. They go on every photo in this batch.
- **Who's in the photo?**: optional. It goes on every photo in this batch. Once a photo is approved, everyone signed in can read what you wrote, and your tags.
- The box you must tick: your permission for Census to use the photos. Read it on the screen.
- **Choose photos**: pick pictures you already have.
- **Take a photo**: use the camera.

**Choose photos** and **Take a photo** stay grey until you tick the permission box.
`,
      },
      {
        id: "consent",
        md: `
### What ticking the box means
Read the words beside the box: they are what you agree to. In short, you are saying the photos are yours to share and the people who can be recognized in them are okay with it, and you give Black Rock City Census and Burning Man Project a free, permanent right to use and share them.

- **Before a photo is approved** you can edit or delete it.
- **After it is approved you cannot withdraw the permission.** You can ask for the photo to be removed, and Census decides.
`,
      },
      {
        id: "upload",
        md: `
### Add photos
1. Set **Year**, **Credit** and, if you like, **Tags** and **Who's in the photo?** Do this first: sending starts as soon as you pick the pictures.
2. Tick the permission box.
3. Tap **Choose photos** or **Take a photo** and pick.
4. Wait while it says **Uploading** (a number) **of** (a number)**…**. Stay on this screen until it finishes.
5. You see a summary, for example "3 added." or "2 added, 1 already uploaded."

- Up to 200 at a time. If you pick more, only the first 200 are sent: add the rest afterwards.
- 25 MB each at most.
- Photos are converted to JPEG, very large ones are made smaller, and location data is removed.
- A picture you added before is counted as **already uploaded** and is not added twice.

To change or delete one afterwards, see [one photo](help:public.photo).
`,
      },
      {
        id: "upload-errors",
        md: `
### If some fail
The summary lists each file that failed, with the reason:
- **Photos can be up to 25 MB each**: send a smaller copy.
- **That file isn't a photo we can read**: pick a picture file.
- **Please agree to how we may use your photos**: tick the box.
- **couldn't send it**: check your connection and pick the file again.
`,
      },
      {
        id: "grid",
        md: `
### The small pictures
Tap one to open it. Under each you see **Private** or **Approved** (on **Shared**, the year), and the credit name. **⚠️ Removal requested** means someone has asked for it to be taken down.

On your own photos that are not yet approved there are two icons: **Edit** (a pencil) and **Delete** (a bin). **Delete** asks **Delete this photo for good?** first.

An empty tab says **No photos yet.** or **No approved photos yet.**
`,
      },
      {
        id: "curate",
        when: "content-editor",
        md: `
### Curate
You have a third tab, **Curate**: everyone's photos, removal requests first. Approving a photo lets every signed-in volunteer see it.

- **Approve** (a tick) under a photo approves it at once.
- **Edit** and **Delete** work on anyone's photo. **Delete** is for good.

Nobody is emailed about removal requests, so look here for them. An empty tab says **Nobody has uploaded photos yet.**

Check that you are happy for every volunteer to see a photo before you approve it. See [one photo](help:public.photo).
`,
      },
      {
        id: "back",
        md: `
How you get back here: **☰**, then **Photos**.
`,
      },
      {
        id: "on-playa",
        when: "on-playa",
        md: `
**Photos** is left out of the menu on playa and on Census tablets, because it needs the internet. Add your photos from your own phone or computer when you are home.
`,
      },
    ],
  },
  {
    id: "public.photo",
    screens: ["dialog:photo", "/photos"],
    task: "Reports, photos and contact",
    title: "One photo",
    who: "signed-in",
    related: ["public.photos"],
    blocks: [
      {
        id: "what",
        md: `
The window shows one photo, larger, with small labels: the year, **📷** and the credit name, **Private** or **Approved**, and **Removal requested** if someone has asked.

**Close** shuts the window. Changes you typed and did not save are dropped.
`,
      },
      {
        id: "mine",
        md: `
### Your photo, not yet approved
You can change:
- **Who's in the photo?**
- **Tags**: separate with commas.
- **Credit**: **My playa name**, **My default world name** or **No credit**.
- **Year**.

Nothing changes until you tap **Save**. You see **Photo saved** and the window closes.

To turn or crop the picture:
1. Tap **Edit picture**.
2. Use the two turn icons (**Rotate left**, **Rotate right**). Turning clears any crop, so turn first.
3. Drag on the photo to crop it.
4. **Back to the original** undoes turning and cropping.
5. Tap **Save**.

Your original picture is kept, so you can go back to it until the photo is approved.

**Delete** (red) asks **Delete this photo for good?** You then see **Photo deleted**. This is how you take back a photo before it is approved.
`,
      },
      {
        id: "approved",
        when: "!content-editor",
        md: `
### After approval
Once a photo is approved you can no longer edit or delete it, or change its credit. Your own photo then says: **This photo has been approved, so it may already be in use. You can ask us to remove it, and we'll decide whether we can.**
`,
      },
      {
        id: "removal",
        when: "!content-editor",
        md: `
### Ask for a photo to be removed
You can do this for any approved photo, yours or someone else's, for example if you are in it and do not want to be.

1. Open the photo.
2. Tap **Request removal**.
3. Type in **Why should it be removed?**
4. Tap **Send removal request**. It stays grey until you have typed something.
5. You see **Removal requested**.

The photo stays visible until a curator decides. You cannot cancel the request here; use [the contact form](help:public.contact) if you change your mind or it is urgent. If **Request removal** is not there, someone has already asked.
`,
      },
      {
        id: "curator",
        when: "content-editor",
        md: `
### What curators can do
You can edit, turn, crop and **Delete** any photo, approved or not.

- **Approved: signed-in volunteers can see it**: a switch. It works at once, without **Save**: you see **Approved** or **Made private**, and the window closes.
- **Download**: saves a copy.
- **Credit** choices mean the names of the person who added the photo, not yours.
- **Removal request:** (the person's reason) shows when someone has asked. **Keep it (clear request)** closes the request and keeps the photo; you see **Request cleared**. To take it down, switch **Approved** off or **Delete** it.
`,
      },
      {
        id: "back",
        md: `
How you get back here: [Photos](/photos), then tap the picture.
`,
      },
    ],
  },
  {
    id: "training.game-controls",
    screens: [
      "dialog:game-how-to-play",
      "dialog:game-shift-lead",
      "dialog:game-paused",
      "/training/sampling-game",
    ],
    task: "Training",
    title: "The practice game's windows",
    who: "signed-in",
    related: ["training.game", "training.list"],
    blocks: [
      {
        id: "what",
        md: `
These windows belong to the [Random Sampling practice game](help:training.game). Nothing in them is a real sample.

### How to play
It opens by itself when you have no saved progress for **Gate** or **Airport**. Read it, then tap **Let's go**. To see it again, tap **How to play** under the meter.

### Your Shift Lead
Sometimes your Shift Lead has an instruction for you. Read it and tap **Got it** to carry on. Do what it says.

### Paused
**Pause** covers the screen with **Paused. Your progress is saved to your account, so you can also come back later.** Tap **Resume** to carry on. The game has no time limit, so you can also just stop.
`,
      },
      {
        id: "restart",
        md: `
### Restart
**Restart** asks **Start over? Your meter goes back to zero.** **OK** clears your practice meter and ticks for the game you are on (**Gate** or **Airport**). It cannot be undone. A module already recorded as complete on your account stays recorded. **Cancel** changes nothing.
`,
      },
      {
        id: "problems",
        md: `
**Couldn't load your progress. Check your connection and reload.**: check you are connected, then reload the page.
`,
      },
      {
        id: "back",
        md: `
How you get back here: [Training](/training), then the practice game.
`,
      },
    ],
  },
  {
    id: "account.auth-complete",
    screens: ["/auth/complete"],
    task: "Signing in and your account",
    title: "Finishing sign-in",
    related: ["account.sign-in"],
    blocks: [
      {
        id: "what",
        md: `
This screen appears for a moment after you sign in with your Burning Man account. It only shows a spinning circle. There is nothing to tap.

Then you see a message with your playa name and default world name followed by "has signed in", and you land on your own checklist page, or on the screen you were trying to open.
`,
      },
      {
        id: "problems",
        md: `
### If it goes wrong
- You are sent to [Sign in](/sign-in) with **Sign in failed: missing data** or **Sign in failed: invalid data**. Try signing in again from there.
- If the spinning circle does not go away, open [Sign in](/sign-in) and start again.
- Still stuck: send a message with [the contact form](help:public.contact) and say what the screen showed.
`,
      },
      {
        id: "back",
        md: `
How you get back here: you do not need to. See [how to sign in](help:account.sign-in).
`,
      },
    ],
  },
  {
    id: "account.unsubscribe",
    screens: ["/unsubscribe"],
    task: "Signing in and your account",
    title: "Stop Census emails",
    related: ["account.settings"],
    blocks: [
      {
        id: "what",
        md: `
> Opening this screen turns Census emails **off at once** for the account that is **signed in on this device**. It does not ask first. That may not be the person the email was sent to.

The link at the bottom of a Census email brings you here.
`,
      },
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
You are asked to sign in first. As soon as you have, your emails are turned off.
`,
      },
      {
        id: "signed-in",
        when: "signed-in",
        md: `
You see **You have been unsubscribed from Census emails. You can re-subscribe from your info page.** and your [App settings](#settings) open.
`,
      },
      {
        id: "undo",
        md: `
### Turn emails back on
1. Tap your initials (top right), then **App settings**.
2. Tick **Receive emails from Census**. It saves at once, and you see **Email preference updated**.
`,
      },
      {
        id: "stops",
        md: `
### What stops
Emails and calendar entries about your shifts (you were given one, dropped or were removed from one, one was canceled or brought back), reminders about text you owe the content calendar, invitations to fill out a form and decisions on a form. Emails skipped while you are unsubscribed are not sent later.

### What does not stop
- Your Setup Access Pass, if Census emails it to you.
- A link you ask a Lab tablet to email you.
- Reminders sent to shift leads at the end of a shift.
- Messages that people write to you, and mailing lists you are on. Those are managed where you joined them.

Your shifts, your account and your sign-in are not affected.
`,
      },
      {
        id: "problems",
        md: `
A red message means nothing was changed. If it says changes are paused, try again after the [yellow banner](help:general.read-only) is gone.
`,
      },
      {
        id: "back",
        md: `
How you get back here: you do not need this screen again. Your choice is under your initials, then **App settings**.
`,
      },
    ],
  },
];
