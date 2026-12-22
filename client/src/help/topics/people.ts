// Written by scripts/help-copy.ts; editing by hand is fine too.
import type { IHelpTopic } from "../types";

export const PEOPLE_TOPICS: IHelpTopic[] = [
  {
    id: "admin.menu",
    screens: ["/help", "menu: ☰ Admin / Tools / Admin setup"],
    task: "The menu",
    title: "The extra parts of the menu",
    who: "admin | perm:shift_setup:update | form-results | content-editor | form-editor | perm:entry:key | perm:entry:lead | perm:entry:view | perm:entry:export | perm:volunteer_passcode:reset",
    related: [
      "people.volunteers",
      "roles.list",
      "permissions.page",
      "admin.settings",
    ],
    blocks: [
      {
        id: "open",
        md: `
### What this is
Under the everyday entries, the menu has extra entries for people who help run Census. You only see the ones you may use.

1. Tap ☰ (top left).
2. Scroll down past **Home**, **Shifts** and the other everyday entries.
3. Tap an entry to open that page. Opening a page changes nothing.
`,
      },
      {
        id: "admin",
        when: "admin",
        md: `
### Admin
You see this heading because you hold the **Admin** role. In the order shown:

- [Volunteers](/volunteers): everyone with an account, and how their shifts stand. See [the Volunteers list](help:people.volunteers).
- [Forms](/forms): the sign-up and survey forms.
- [Roles](/roles): the roles, and who holds each. See [roles](help:roles.list).
- [Drafts](/drafts): changes waiting to be published. See [how to publish a draft](help:drafts.review).
- [Results](/results): what people answered in forms.
- [Reset passcode](/passcode-reset): give a volunteer a new passcode. See [how to reset a passcode](help:account.passcode-reset).
- [Public Home page](/home): what a visitor sees before signing in.
- [Emails](/emails): the words of the emails the app sends.
- [Shared text](/shared-text): links and addresses used in more than one place.
- [Content calendar](/content-calendar): when the year's pages and forms are released.
- [Data entry](/data-entry): typing in paper surveys.
- [Settings](/settings): testing switches for this browser. It is not your **App settings**. See [Settings](help:admin.settings).
`,
      },
      {
        id: "setup",
        when: "admin",
        md: `
### Admin setup
In the order shown:

- [Dates](/dates): the days of the event and their names. See [dates](help:dates.list).
- [Publishing](/publishing): when sign-ups and other things open and close. See [publishing windows](help:publishing.windows).
- [Permissions](/permissions): who may do what. See [permissions](help:permissions.page).
- [Logs](/logs): who used the app, what went wrong, and what was changed. See [logs](help:admin.logs).
- Setup Access Passes, shown as [SAPs](/saps). See [SAPs](help:admin.saps).
- [Planning](/planning): a separate Census app. See **Planning** below.
- [Printing](/printing): labels and shift sheets. See [printing](help:admin.printing).
- [QR Codes](/qr-codes): make and download QR codes. See [QR codes](help:admin.qr-codes).
- [Provision Tablet](/provision-tablet): make a device a Census tablet. See [tablets](help:admin.tablets).
- **Shifts**: a group that starts open. Tap **Shifts** to close or open it. Inside are [Categories](/shifts/categories), [Positions](/shifts/positions) and [Types](/shifts/types).

### Planning
Tapping **Planning** shows **Opening planning…**, then opens the planning app in the same tab and signs you in. It needs the internet. That app is not covered here.

- It keeps its own list of users, so holding **Admin** here is not enough by itself.
- If its sign-in page says your account is not on the planning list yet, ask whoever looks after that list to add you.
- If its sign-in page says your link from the Census app expired, come back here and tap **Planning** again. A slow link, or one used twice, does this.
- A plain page saying **Planning link is not set up** means this copy of Census is not connected to the planning app. Tell whoever looks after Census.
- Your browser's back button takes you back to Census.

> If **Admin setup** is missing although you hold the **Admin** role, **Mock account type** is switched on in **Settings**. Switch it off. See [Settings](help:admin.settings).
`,
      },
      {
        id: "tools-shifts",
        when: "!admin & perm:shift_setup:update",
        md: `
### Tools: shift setup
- [Categories](/shifts/categories), [Positions](/shifts/positions) and [Types](/shifts/types): how shifts are set up. See [shift types](help:types.list).
- [Drafts](/drafts): changes to shift setup that are waiting to be published. See [drafts](help:drafts.review).
`,
      },
      {
        id: "tools-results",
        when: "!admin & form-results",
        md: `
### Tools: form answers
- [Results](/results): the answers to the forms you may read.
`,
      },
      {
        id: "tools-content",
        when: "!admin & content-editor | !admin & form-editor",
        md: `
### Tools: the year's text
- [Content calendar](/content-calendar): when the year's pages and forms are released.
`,
      },
      {
        id: "tools-entry",
        when: "!admin & perm:entry:key | !admin & perm:entry:lead | !admin & perm:entry:view | !admin & perm:entry:export",
        md: `
### Tools: surveys
- [Data entry](/data-entry): paper surveys typed into Census.
`,
      },
      {
        id: "tools-passcode",
        when: "!admin & perm:volunteer_passcode:reset",
        md: `
### Tools: passcodes
- [Reset passcode](/passcode-reset): give a volunteer a new passcode. See [how to reset a passcode](help:account.passcode-reset).
`,
      },
      {
        id: "missing",
        md: `
### An entry is missing
- Your menu is filled in when you sign in. If someone has just given you a role, sign out (bottom of the menu) and sign in again.
- A page you may not use says **You don't have permission to view this page.** Ask a person with the **Admin** role if you need it.

### How you get back here
Open the menu (☰, top left). For the everyday entries, see [finding your way around](help:general.getting-around).
`,
      },
    ],
  },
  {
    id: "people.volunteers",
    screens: ["/volunteers"],
    task: "People",
    title: "The Volunteers list",
    who: "admin",
    related: ["roles.what-they-change", "admin.saps", "admin.printing"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Other people's.** The list holds everyone who has an account in this app and has not been deleted, with or without shifts. You are on it too. Treat what you see here as private.

### What this screen is for
Find a volunteer, see how their shifts stand, and open their page. Nothing can be changed on this screen.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **Volunteers** picture heading.
- Above the table, on the right: **Search** (a magnifying glass) and **Filter Table** (a funnel).
- The table: 100 people to a page, sorted by **Playa name**, A to Z.
- At the bottom: **Rows per page:** and arrows to move between pages.

There is no download or print button here. Printed lists are on [Printing](/printing). See [printing](help:admin.printing).

### The columns
- **Playa name** and **Default world name**: the two names on their account.
- **Attended**: the number of their shifts they are checked in for.
- Census Shift Points (**CSP**): added up over every shift they are still signed up for. It counts shifts not yet worked, shifts they missed, and shifts from any year the app holds. It is not only points earned this year.
- **Absent**: shifts that have ended and they were not checked in. Shown as a number on red.
- **Remaining**: shifts that have not ended yet and they are not checked in. Shown as a number on green.
- **Notes**: a speech bubble. Pink means there is a note about this person. Grey means there is none. Read the note on their page.

A grey **0** means none. A shift that was removed from a person is not counted. A canceled shift that they are still listed on is counted.
`,
      },
      {
        id: "steps",
        md: `
### Find someone
1. Tap **Search**.
2. Type part of their playa name or default world name. The list gets shorter as you type.
3. Close the search box to see everyone again.

### Show only some people
1. Tap **Filter Table**.
2. Tick **One or more** under **Absent** to see people who missed at least one shift. Tick **One or more** under **Remaining** to see people who still have a shift to come. Tick **Recorded** under **Notes** to see people who have a note.
3. Close the filter box. A small label above the table shows each filter that is on, such as **Absent: One or more**.
4. To clear, tap the x on a label, or tap **Reset all filters** in the filter box.

If you use two filters, a person must match both.

### Sort
Tap a column name. Tap it again to reverse the order. A third tap undoes your sort.

### Open someone's page
1. Tap anywhere on their row.
2. Their page opens, with their shifts, checklist and **Admin** section, where you can change their roles and notes. See [another volunteer's page](help:home.another-volunteer).

Opening a page changes nothing.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
### On a phone
Each person is shown as a card, with the column names beside the numbers. Tap a card to open their page. There are no column headings to tap, so use **Search** and **Filter Table**.
`,
      },
      {
        id: "problems",
        md: `
### If something looks wrong
- A spinning circle: the list is still loading. It can take a moment.
- **Sorry, no matching records found**: nobody matches your search or filters. Clear them.
- **Well this is awkward...seems like something went wrong on our end :( Please try refreshing the page**: reload the page. If it happens again, tell the Census tech people what you were doing.
- Someone is missing: they may not have an account yet. See [how an account is created](help:account.create).

### How you get back here
Open the menu (☰, top left) and tap **Volunteers**. From a person's page, tap **Volunteers** near the top.
`,
      },
    ],
  },
  {
    id: "roles.what-they-change",
    screens: ["/roles", "/permissions"],
    task: "Roles and permissions",
    title: "Roles and permissions: what they change",
    who: "admin | perm:permissions:manage",
    related: ["roles.list", "roles.volunteers", "permissions.page"],
    blocks: [
      {
        id: "meaning",
        md: `
### Whose record
A role is put on one volunteer's account. A permission rule is shared and can touch many people.

### A role
A role is a label on a volunteer's account. It is not a position: a position is the job someone takes on a shift. A role can change what a person sees, what they may do, what is on their checklist, and whether they get email. They hold it until it is removed.

### A permission
A permission is a rule that says who may do one particular thing, such as **Add someone to a shift**. A rule can name a role. Then everyone who holds that role may do that thing. Changing a rule affects everyone it names, at once.

### When a change takes effect
What a person may do changes at once. Their menu changes the next time they sign in.
`,
      },
      {
        id: "effects",
        when: "admin",
        md: `
### What particular roles change
- **Admin**: opens the **Admin** and **Admin setup** menus, and lets them see and change other people's records. Give it with care. It can only be given or removed on [Roles](/roles), not on a person's page.
- **NoLogin**: they cannot sign in, and if they are signed in now it stops working. With a passcode they see **Please contact Census**.
- **DoNotContact**: the app sends them no email at all, including shift emails, passes and invitations.
- **EmailUnsubscribed**: set when the person unticks **Receive emails from Census**. Their automatic emails about shifts and forms stop. See [their email setting](help:account.settings).
- **NoCamping** and **NoTicketHelp**: meant to keep someone out of the camping form and the ticket help form. It works when the form is set to be hidden from that role.
- **FormEditor**: they can create and change forms, read the answers, and publish drafts.
- **ContentEditor**: they can change and publish the words in the app and in its emails.
- **LeadInvite** and **Census Driver**: they are asked which lead or driver shifts they can work. See [lead shifts](help:lead-shifts.schedule).
- The signed Behavioral Standards role: needed before a first shift. If you add it by hand, the person is not asked to sign. If you remove it, they are asked again.
- The training roles (on a person's page, names such as **Training: Census Basics**): that training shows as completed.
- **Staff**: their checklist shows **Staff — Early entry confirmed** and no shift point totals, and they are treated differently on the Setup Access Pass screen, [SAPs](/saps).
- **OtherSAP**: they are getting their Setup Access Pass from another group. **SAPs** shows **External SAP**.
- **CounterCultureCamp**, **CensusLabCamp** and other roles that carry a points target: their checklist gets a **Meet shift requirements for …** line.

### Roles used elsewhere
- A shift position can require a role, or be hidden from a role. A person without a required role sees **Requires the … role** when adding it. See [shift positions](help:positions.edit).
- A form can invite a role, be hidden from a role, or let a role read its answers. Giving someone an invited role while the form is published and open emails them once: **Census: you're invited to fill in …**.
- A role with **Discord** switched on is copied to the Census Discord server for people who have connected their Discord account.
- A permission rule can name the role. See [permissions](help:permissions.page).

### Roles that can come back
**Staff** and the camp roles can also be given by the app when someone signs in with their Burner Profile, from a list it holds. If you remove one of these, it can come back at their next sign-in.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open this from the help on the **Roles** or **Permissions** page, or find it in [Help](/help).
`,
      },
    ],
  },
  {
    id: "roles.list",
    screens: ["/roles"],
    task: "Roles and permissions",
    title: "The Roles page",
    who: "admin",
    related: ["roles.what-they-change", "roles.create", "roles.volunteers"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
The list of roles is shared by everyone. A change here can touch every volunteer who holds that role.

### What this screen is for
See every role, create, rename and delete roles, choose where a role shows, and open the list of people who hold one. For what a role does, see [roles and permissions](help:roles.what-they-change).
`,
      },
      {
        id: "drafts",
        md: `
### Two ways a change is saved
- Changes to a role itself (create, rename, delete, **Display**, **Discord**) are saved as a **draft**. Nothing changes until the draft is published on [Drafts](/drafts). See [how to publish a draft](help:drafts.review).
- Adding or removing a **person** is not a draft. It happens at once.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **Roles** picture heading.
- A blue box, only when changes are waiting: **Unpublished draft: … (saved by …).** or **… unpublished drafts here.**, followed by **Live pages show the published version until it's published.** Tap **Review** to open [Drafts](/drafts).
- **Create role**: opens a window. See [how to create a role](help:roles.create).
- **Search** (magnifying glass): type part of a role name.
- The table, sorted by **Name** from A to Z, 100 rows to a page.

### The columns
- **Name**: the role.
- **Display**: a switch. On, the role is listed in the **Roles** box in the **Admin** section of a volunteer's page, where it can be given or taken away. Off, it is not listed there. It does not change what the role does, and holders keep it.
- **Discord**: a switch. On, the role is meant to be copied to the Census Discord server for people who have connected their Discord account.
- **Actions**: the **•••** button. It opens **View volunteers**, **Update role** and **Delete role**.

### Built-in roles that are locked
A few roles, such as **Admin**, **Core Crew** and the signed Behavioral Standards role, have a grey **Display** switch, and **•••** offers only **View volunteers**. They cannot be renamed or deleted.
`,
      },
      {
        id: "steps",
        md: `
### Turn Display on or off
1. Find the role.
2. Tap its **Display** switch.
3. A green message ends **role display on saved as a draft. Publish it from Drafts.** (or **off**). The switch does not move yet.
4. Open [Drafts](/drafts), check the card named **Role "…": display on** (or **off**), and tap **Publish**.
5. The switch now shows the new setting.

To give up before publishing, tap **Discard** on that card. To undo after publishing, tap the switch again and publish again.

### See who holds a role
1. Tap **•••** on the role's row.
2. Tap **View volunteers**. See [the people in a role](help:roles.volunteers).

### Create, rename or delete
- [How to create a role](help:roles.create)
- [How to rename a role](help:roles.update)
- [How to delete a role](help:roles.delete)
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
### On a phone
Each role is shown as a card. **Display**, **Discord** and **•••** are inside the card.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Census is in read-only mode. You can look at roles and who holds them. Creating, changing and deleting are paused, and trying one shows the read-only message.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **Bad draft**: the change was not saved. Nothing changed. Tell the Census tech people which switch or button you used.
- **Built-in roles can't be changed**: that role is locked.
- **Well this is awkward...seems like something went wrong on our end :( Please try refreshing the page**: reload the page.

### How you get back here
Open the menu (☰, top left) and tap **Roles**.
`,
      },
    ],
  },
  {
    id: "roles.create",
    screens: ["dialog:create-role"],
    task: "Roles and permissions",
    title: "Create a role",
    who: "admin",
    related: ["roles.list", "roles.add-volunteer", "permissions.page"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
A role is shared setup. Nobody holds a new role until you add them.

### What is in the window
The window is titled **Create role**.

- **Name** (required): what the role is called everywhere it is listed.
- **Cancel**: closes without saving.
- **Create role**: saves. It is grey while **Name** shows an error.
- **X** (top right) or a tap outside the window: closes without saving.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. [Open Roles](/roles) and tap **Create role**.
2. Type the **Name**.
3. Tap **Create role**.
4. A green message ends **role saved as a draft. Publish it from Drafts.**
5. Open [Drafts](/drafts) and tap **Publish** on the card named **New role "…"**.

The role is not in the list until you publish it. It starts with **Display** on and **Discord** off, and it does nothing by itself.

### Then
- Add people: [how to add someone to a role](help:roles.add-volunteer).
- Give it abilities: [permissions](help:permissions.page).
- Require it for a shift position: [shift positions](help:positions.edit).

### Undo
Before publishing, tap **Discard** on the draft. After publishing, delete the role. See [how to delete a role](help:roles.delete).
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Changes are paused. The role cannot be created until read-only mode is off.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Name is required**: type a name.
- **… role has been added already**: there is already a role with that name. Choose another, or use the one that exists.

### How you get back here
[Open Roles](/roles) and tap **Create role**.
`,
      },
    ],
  },
  {
    id: "roles.update",
    screens: ["dialog:update-role"],
    task: "Roles and permissions",
    title: "Rename a role",
    who: "admin",
    related: ["roles.list", "roles.delete", "roles.what-they-change"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
The role is shared. A new name shows for everyone who holds it.

### What is in the window
The window is titled **Update role**.

- **Name** (required): starts with the current name.
- **Cancel**: closes without saving.
- **Update role**: saves.
`,
      },
      {
        id: "steps",
        md: `
> Some parts of the app find a role by its name, for example the camp and training roles on a volunteer's page. Renaming such a role can change what those parts show. Do not rename a role unless you know what uses it.

### Steps
1. [Open Roles](/roles).
2. Tap **•••** on the role's row, then **Update role**.
3. Change the **Name**.
4. Tap **Update role**.
5. A green message ends **role saved as a draft. Publish it from Drafts.**
6. Open [Drafts](/drafts) and tap **Publish** on the card named after the old name.

The people who hold the role keep it, and permission rules that name it still apply.

### Undo
Before publishing, tap **Discard**. After publishing, rename it back and publish again.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Changes are paused. The role cannot be renamed until read-only mode is off.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Name is required**: type a name.
- **… role has been added already**: another role already has that name.
- There is no **Update role** in the menu: the role is built in and locked.

### How you get back here
[Open Roles](/roles), tap **•••** on the role, then **Update role**.
`,
      },
    ],
  },
  {
    id: "roles.delete",
    screens: ["dialog:delete-role"],
    task: "Roles and permissions",
    title: "Delete a role",
    who: "admin",
    related: ["roles.list", "roles.update"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
The role is shared. A role cannot be deleted while anyone holds it.

### What is in the window
The window is titled **Delete role**. It shows one of two things.

- People still hold it: **To delete …, this role must be removed from the following volunteers:** and their names. **Delete role** is grey.
- Nobody holds it: **Are you sure you want to delete … role?** with **Cancel** and **Delete role**.
`,
      },
      {
        id: "steps",
        md: `
> Before you delete, check that no shift position, form or permission rule uses the role. The window does not check this. A position that still requires a deleted role cannot be filled the normal way.

### If people still hold it
1. Tap **Cancel**.
2. Tap **•••** on the role, then **View volunteers**.
3. Remove each person. See [how to take someone out of a role](help:roles.remove-volunteer).
4. Open **Delete role** again.

### If nobody holds it
1. [Open Roles](/roles).
2. Tap **•••** on the role, then **Delete role**.
3. Tap **Delete role** in the window.
4. A green message ends **role delete saved as a draft. Publish it from Drafts.** The role is still there.
5. Open [Drafts](/drafts) and tap **Publish** on the card named **Delete role "…"**.

### Undo
Before publishing, tap **Discard** on the draft. After publishing, the Roles page has no button to bring it back. See [change history](help:admin.change-history).
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Changes are paused. The role cannot be deleted until read-only mode is off.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Volunteers still have this role. Remove it from them first.** (when publishing): someone was given the role after the draft was saved. Remove them, then publish.
- A spinning circle in the window: it is still checking who holds the role.
- There is no **Delete role** in the menu: the role is built in and locked.

### How you get back here
[Open Roles](/roles), tap **•••** on the role, then **Delete role**.
`,
      },
    ],
  },
  {
    id: "roles.volunteers",
    screens: ["/roles/[roleId]/volunteers"],
    task: "Roles and permissions",
    title: "The people who hold a role",
    who: "admin",
    related: [
      "roles.add-volunteer",
      "roles.remove-volunteer",
      "roles.what-they-change",
    ],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Other people's.** These are the volunteers who hold the role named above the table.

### What this screen is for
See who holds one role, add people and take people out. Changes here happen **at once**. They are not drafts.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **Role volunteers** picture heading.
- **Roles** and **Role volunteers**: tap **Roles** to go back to the list.
- The name of the role.
- **Add volunteer**: opens a window. See [how to add someone](help:roles.add-volunteer).
- **Search** (magnifying glass): type part of a name.
- The table, sorted by **Playa name** from A to Z, 100 rows to a page.

### The columns
- **Playa name** and **Default world name**: the two names on their account.
- **Actions**: the **•••** button.
`,
      },
      {
        id: "steps",
        md: `
### Open a person's page
1. Tap **•••** on their row.
2. Tap **View account**. See [another volunteer's page](help:home.another-volunteer).

### Add or remove
- [How to add someone to a role](help:roles.add-volunteer)
- [How to take someone out of a role](help:roles.remove-volunteer)

To see what holding this role does, see [roles and permissions](help:roles.what-they-change).
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
### On a phone
Each person is shown as a card, with **•••** inside it.
`,
      },
      {
        id: "problems",
        md: `
### If something looks wrong
- **Sorry, no matching records found**: nobody holds the role, or your search matches nobody.
- A spinning circle: the list is still loading.
- **Well this is awkward...seems like something went wrong on our end :( Please try refreshing the page**: reload the page.

### How you get back here
Open the menu (☰, top left), tap **Roles**, tap **•••** on the role, then **View volunteers**.
`,
      },
    ],
  },
  {
    id: "roles.add-volunteer",
    screens: ["dialog:add-role-volunteer"],
    task: "Roles and permissions",
    title: "Add someone to a role",
    who: "admin",
    related: [
      "roles.volunteers",
      "roles.remove-volunteer",
      "roles.what-they-change",
    ],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
**The person you choose in Name.** It is not you unless you choose yourself. Read the name before you save.

### What is in the window
The window is titled **Add role volunteer**.

- **Name** (required): tap it and type. Pick a volunteer from the list, shown as playa name and default world name.
- **Cancel**: closes without saving.
- **Add volunteer**: saves.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. [Open Roles](/roles), tap **•••** on the role, then **View volunteers**.
2. Tap **Add volunteer**.
3. Choose the person in **Name**.
4. Tap **Add volunteer**. There is no second "are you sure?".
5. A green message ends **role has been added**.

### What changes
- They hold the role at once, with everything it gives. See [what roles change](help:roles.what-they-change).
- New menu entries appear for them the next time they sign in.
- If a published, open form invites this role, they are emailed **Census: you're invited to fill in …**, once per form, unless they turned email off or hold **DoNotContact**. No other email is sent for a role.

### Undo
Take them out again. See [how to remove someone](help:roles.remove-volunteer). An invitation email that has been sent cannot be called back.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Changes are paused. Nobody can be added until read-only mode is off.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Volunteer is required**: choose a name from the list.
- **… for … role has been added already**: they already hold it. Nothing to do.
- A name is missing from the list: they may not have an account yet.

### How you get back here
Open the role's people, then tap **Add volunteer**.
`,
      },
    ],
  },
  {
    id: "roles.remove-volunteer",
    screens: ["dialog:remove-role-volunteer"],
    task: "Roles and permissions",
    title: "Take someone out of a role",
    who: "admin",
    related: [
      "roles.volunteers",
      "roles.add-volunteer",
      "roles.what-they-change",
    ],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
**The person named in the window.** It can be you.

### What is in the window
The window is titled **Remove role volunteer** and asks **Are you sure you want to remove … for … role?**

- **Cancel**: nothing changes.
- **Remove volunteer**: saves at once.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. [Open Roles](/roles), tap **•••** on the role, then **View volunteers**.
2. Tap **•••** on the person's row, then **Remove volunteer**.
3. Check both names in the window.
4. Tap **Remove volunteer**.
5. A green message ends **role has been removed**.

### What changes
- They lose what the role gave, at once. Their menu changes the next time they sign in.
- Their checklist can change. See [what roles change](help:roles.what-they-change).
- Shifts they are already signed up for stay on their schedule, even if the position required this role.
- No email is sent.

> A role that the app gives at sign-in, such as **Staff** or a camp role, can come back the next time they sign in with their Burner Profile.

### Undo
Add them again. See [how to add someone](help:roles.add-volunteer).
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Changes are paused. Nobody can be removed until read-only mode is off.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **You can't remove your own Super admin role**: "Super admin" here means the **Admin** role. Another person with that role has to do it.
- **Can't remove the last Super admin**: someone else must be given the **Admin** role first.

### How you get back here
Open the role's people, tap **•••** on the row, then **Remove volunteer**.
`,
      },
    ],
  },
  {
    id: "permissions.page",
    screens: ["/permissions"],
    task: "Roles and permissions",
    title: "Permissions: who may do what",
    who: "admin | perm:permissions:manage",
    related: ["roles.what-they-change", "roles.list"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
These rules are shared. One line can change what many people may do.

### What this screen is for
It lists who may do what. Someone may do something if **any** line allows it. There are no lines that forbid: to take something away, remove every line that gives it.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **Permissions** picture heading.
- **Someone may do something if any line below allows it. Always true, whatever is here: Admins keep this page, and nobody sees or writes their own review. Every change is kept in the history.**
- The **Allow** box, where you add a line.
- One box for each thing that can be allowed. Inside are its lines, each with a bin button to remove it. An empty box means no line gives it.
- **Roles that include other roles**.

### The Allow box
- **To**: the thing to allow.
- **Who**: **Anyone, signed in or not (tablets)**, **Anyone signed in**, **A role**, or **The shift's leads**. It starts on **A role**.
- **Role**: shown only when **Who** is **A role**.
- **Acting on**: **anyone**, **only themselves**, or **people on the same shift**.
- **Of them**: **anyone**, **leads only**, or **non-leads only**.
- **When**: **any time**, **Check-in window (1 hour before to 2 hours after)**, **Tablet walk-up (30 minutes either side of the start)**, or **Until a day after the shift ends**.
- **Where**: **anywhere**, **off playa** or **on playa**.
- **Add**: grey until you choose **To**, and **Role** if **Who** is **A role**.

### What can be allowed
- **Add someone to a shift**, **Remove someone from a shift**, **Check someone in**, **Cancel a shift**
- **Edit shifts**: shift types, positions, categories and times.
- **See reviews**, **Leave reviews**
- **Look up and reset a passcode**
- **Edit permissions**: this page.
- **Edit the training pages (#817)**
- **Key survey forms on a data-entry laptop**, **Fix survey forms keyed on shifts you lead**, **See all keyed survey forms**, **Download survey data (#734)**

### How to read a line
A line says who, then on whom, of which kind, when and where. For example **Anyone signed in · to only themselves** means any signed-in person may do it for themselves.
`,
      },
      {
        id: "add",
        md: `
### Allow something
1. In the **Allow** box, choose **To**.
2. Choose **Who**, and **Role** if you picked **A role**.
3. Narrow it with **Acting on**, **Of them**, **When** and **Where**. Read them: **anyone**, **any time** and **anywhere** give the most.
4. Tap **Add**.

It is saved **at once**. There is no draft and no green message. The new line appears in the box for that thing, and applies to everyone it names straight away.

> **Edit permissions** lets a person give any permission, including to themselves. Give it with great care.

### Take a permission away
1. Find the line in its box.
2. Tap the bin button at the end of the line.
3. A box asks **Remove "…"?** Read the line, then tap **OK**. It is removed at once.

To undo, add the line again with the same choices.
`,
      },
      {
        id: "own",
        when: "!admin",
        md: `
> If you remove the line that lets you edit permissions, this page closes to you. Only a person with the **Admin** role can put it back.

The menu has no entry for this page unless you hold the **Admin** role. Use this link: [Permissions](/permissions).
`,
      },
      {
        id: "includes",
        md: `
### Roles that include other roles
**Holding the first role counts as holding the second too.** Each line reads "first role includes second role".

1. Choose the first role in **Role**.
2. Choose the second in **Includes**.
3. Tap **Add**. It applies at once.

To remove a line, tap its bin button. **There is no second question**: it goes at once. To undo, add it again.

This affects permission lines only. It does not put the second role on anyone's account, and it does not open menus or pages that look for the role itself.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
Changes are paused. You can read the lines. Adding and removing show the read-only message.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Bad grant**: a choice is not valid, for example the role has just been deleted. Reload the page and choose again.
- **Forbidden**: you may no longer edit permissions.
- **You don't have permission to view this page.**: you may not open it.
`,
      },
      {
        id: "links",
        when: "admin",
        md: `
### Where to go next
- [Roles](/roles) to give people a role. See [roles and permissions](help:roles.what-they-change).
- [Change history](/logs) shows every change to these lines. See [change history](help:admin.change-history).

### How you get back here
Open the menu (☰, top left) and tap **Permissions**.
`,
      },
    ],
  },
  {
    id: "admin.settings",
    screens: ["/settings"],
    task: "Admin tools",
    title: "Settings: testing switches",
    who: "admin",
    related: ["admin.menu"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
**Only this browser's.** These switches change what you see here. They change nothing for other people.

This is not **App settings**, which holds your own preferences. See [App settings](help:account.settings).

### What this screen is for
Trying the app as a different kind of user, or at a different date and time.

> The switches change what this browser **shows**. They do not change what you are allowed to do, or the real time. **Anything you save while a switch is on is saved for real.**
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **Settings** picture heading.
- **Developer mode**: the heading over the switches.
- **Mock account type**: see the app as another kind of user.
- **Mock date and time**: make the screens behave as if it were another moment.
- **Disable idle logout**: stops this device signing you out by itself.
- **Reset settings**: turns all of them off.

### The floating box
While **Mock account type** or **Mock date and time** is on, a small box stays at the bottom left of every page.

- **Account type**: **Admin** (where it starts), **Authenticated** (signed in, no special rights) or **Unauthenticated** (signed out).
- **Date and time**: pick the moment to pretend it is. It starts at the moment you switched it on.
`,
      },
      {
        id: "steps",
        md: `
### See the app as someone else
1. [Open Settings](/settings).
2. Turn on **Mock account type**.
3. In the floating box, choose the **Account type**.
4. Go to the page you want to check.
5. To stop, come back and turn the switch off, or tap **Reset settings**.

With **Authenticated** or **Unauthenticated**, the **Admin** menu is hidden and this page says **You don't have permission to view this page.** Choose **Admin** in the floating box to get both back. While the switch is on, the **Admin setup** menu is hidden and its pages refuse you, whatever you choose.

### Try another date and time
1. Turn on **Mock date and time**.
2. Set **Date and time** in the floating box.
3. Look at the screens that depend on time, such as the shift list and check-in boxes.
4. Turn the switch off when you finish.

### Stay signed in
1. Turn on **Disable idle logout**.

> On a shared device, the next person would be using your account. Turn it off, or sign out, before you walk away.

### Turn everything off
Tap **Reset settings**. You see **Developer mode settings have been reset**. Closing the browser tab, or signing out, also turns them off.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰, top left) and tap **Settings**, under **Admin**. If a mock has hidden it, choose **Admin** in the floating box first.
`,
      },
    ],
  },
  {
    id: "admin.logs",
    screens: ["/logs"],
    task: "Admin tools",
    title: "Logs: access and errors",
    who: "admin",
    related: ["admin.change-history"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Other people's.** The logs show who used the app, from which device, and what they opened. Treat them as private.

### What this screen is for
Find out what happened: who did what, and what went wrong on a device. Nothing here can be changed on these two tabs.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **Logs** picture heading.
- Three tabs: **Access** (every request to the app, kept 2 months), **Telemetry** (errors and slow responses on people's devices, kept 1 month) and **Change history**. See [change history](help:admin.change-history).
- Filters: **From**, **To**, **Person (id or playa name)**, **Tablet (e.g. C-07)**, and **Path contains** (on **Access**) or **Text contains** (on **Telemetry**).
- A count: **… rows (newest 500 at most)**, or **Loading…**.
- The table.

### The columns
- **When (Pacific)**: date and time, Pacific.
- **Who**: playa name. A number after **#** when there is no name, a dash when nobody was signed in.
- **Tablet**: the tablet's number, or a dash.
- On **Access**: **method**, **path** (the address asked for), **status** (200 to 399 is fine, 400 and up is a refusal or a fault), **ms** (how long it took, in thousandths of a second), **ip** (network address) and **user_agent** (the browser).
- On **Telemetry**: **kind** (**error**, **fetch-failed**, **fetch-slow** or **load-slow**), **page**, **target** (what was being loaded), **status**, **ms** and **message**.
`,
      },
      {
        id: "steps",
        md: `
### Find what happened
1. [Open Logs](/logs) and pick **Access** or **Telemetry**.
2. Set **From** and **To** to the time you care about. Enter them in your device's own time; the table answers in Pacific.
3. Narrow with **Person (id or playa name)** (part of a name is enough), **Tablet (e.g. C-07)** (the start of the number is enough) or the text box.
4. The table updates as you type.

If the count says 500, there may be more. Narrow the time.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **Could not load the log.**: reload the page.
- **0 rows**: nothing matches. Clear a filter. Entries older than the keeping time are gone.

### How you get back here
Open the menu (☰, top left) and tap **Logs**, under **Admin setup**.
`,
      },
    ],
  },
  {
    id: "admin.change-history",
    screens: ["/logs"],
    task: "Admin tools",
    title: "Logs: change history and undo",
    who: "admin",
    related: ["admin.logs"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Anyone's.** Every saved version of the app's records is here: people, roles, sign-ups, shifts and more.

### What this screen is for
See what changed, when and by whom, and put one record back the way it was.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- **Table**: which kind of record. The names in the list are the database's own. The one chosen when you open the tab holds shift sign-ups.
- **From**, **To**: enter them in your device's own time.
- **Changed by (id or playa name)**.
- **Row id contains**: part of the record's number.
- A count: **… versions (newest 200 at most)**.
- The table, newest first.

### The columns
- **Saved (Pacific)**: when that version was saved.
- **By**: who saved it.
- **Tablet**: the tablet's number, or a dash.
- **Row**: the numbers that identify the record.
- **What changed**: each changed item, old value struck through in red, then the new one in green. **created** marks a new record. **deleted after this version** marks one that was later removed.
- **Revert to this**: saves the record as it was **just after** the change on that line.
`,
      },
      {
        id: "steps",
        md: `
> A revert writes straight to the record. It skips the app's usual checks, sends no email, and changes only that one record. Things that normally go with a change do not happen.

### Undo a change
1. Choose the **Table** and find the bad change.
2. Type its number from **Row** into **Row id contains**, to narrow the list. A short number can match other records, so check **Row** on every line you use.
3. Find the next line **below** the bad change with the same **Row**: that is the version you want back.
4. Tap **Revert to this** on that line.
5. Read the box: it names the record and the time. Tap **OK**.
6. You see **Reverted. The old values are now the newest version.**
7. Check the screen where the record shows.

A record that was deleted can be brought back the same way, from its last line.

### Undo the revert
The revert is itself a new line at the top. Revert to the line below it.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
You can read the history. **Revert to this** is paused.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **Could not load the history.**: reload the page.
- **Revert failed: …**: nothing changed. The words after the colon say why. For example, a record cannot come back if something it belongs to is gone.
- **Revert failed: No such version**: reload and try the line again.

### How you get back here
Open the menu (☰, top left), tap **Logs**, then the **Change history** tab.
`,
      },
    ],
  },
  {
    id: "admin.saps",
    screens: ["/saps"],
    task: "Admin tools",
    title: "Setup Access Passes (SAPs)",
    who: "admin",
    related: ["people.volunteers"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Other people's.** The list holds every volunteer with an account, and people added by email who have no account yet. Each thing you tap is about the person on that row.

### What this screen is for
Load the year's batch of passes, give a pass to each person who should have one, and deliver it. A Setup Access Pass lets someone arrive early.

> **Tick Assign only when you want this person to have the pass.**
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The Setup Access Pass picture heading, **SAPs**.
- **Setup Access Pass management — … Upload the year's batch PDF, then assign and deliver passes. A downloaded or emailed SAP is locked.** The year is shown after the dash.
- **Upload SAP batch PDF**. Once passes are loaded, red words beside it read **The … SAPs have been uploaded**.
- **People**: one row for each person.
- **Add off-book person**: for someone with no account yet.
- **All SAPs**: every pass and where it is.

The page refreshes itself about every two and a half minutes, but not while you are typing a note or uploading.

### The People columns
- **Name**: playa name, with the world name in quotes. Tap a name to open their page. **off-book** marks someone added by email. **Staff** marks staff.
- **First shift**: the day of their first shift that earns shift points, or a dash.
- **To-do**: what they still lack, counting Census Shift Points. **Missing BS, 2 trainings, 4 CSP, 1 day** means Behavioral Standards not signed, two trainings, four shift points and one required day. Point at it (or press and hold) for the details. **Complete**, with a green tick, means nothing is missing. **External SAP** means they get a pass from another group. A dash means nothing is tracked (off-book).
- **SAP date**: the date of the pass they have, or a box to choose one.
- **Assign**: a tick box, or a lock once delivered.
- **Deliver**: buttons to send or save the pass.
- **Notes**: your note about their pass.

Twelve shift points are needed, along with the required work days for the day they arrive.

### Row colours
- Grey: not currently getting one of Census's passes (external pass, or staff or no shift before opening, with no date chosen).
- Light red: something is missing.
- Light green: everything is complete.
- Off-book rows are not coloured.

The list is in order of first shift, earliest first, then people with none, by name. There is no search, filter or page control. Use your browser's find to look for a name.
`,
      },
      {
        id: "upload",
        md: `
### Load the Setup Access Passes
1. Tap **Upload SAP batch PDF** and choose the PDF.
2. Wait while it says **Uploading…**.
3. A message says **Ingested …, … duplicate(s)**, and also **unreadable page(s)** if some pages could not be read.
4. Check **All SAPs**.

Uploading the same file again is safe: passes already loaded are counted as duplicates.
`,
      },
      {
        id: "assign",
        md: `
### Choose the date of a Setup Access Pass
The **SAP date** box offers:
- **Auto**, with a day name: the pass date for the day before their first shift, or the latest one left before that.
- **None** or **Staff**: shown in place of **Auto** for people who would not normally get one.
- A day name with a number in brackets: that date, and how many passes are left. **(none left)** means none.

Choosing is saved at once. It does not hold a pass for them.

### Assign a pass
1. Find the person.
2. Check **To-do**. The app does **not** stop you assigning to someone who is missing things.
3. Choose the **SAP date**.
4. Tick **Assign**. A pass of that date is set aside for them at once.

### Take it back before delivery
Untick **Assign**. The pass goes back to the unused ones. Ask the person first whether they already have a copy.

### Change the date
Untick **Assign**, choose another date, tick **Assign** again.
`,
      },
      {
        id: "deliver",
        md: `
### Deliver a pass
1. **Download**: saves the PDF on your device, for you to hand over. **Email**: emails it to the person, with the subject **Your Census Setup Access Pass (SAP)**. You see **SAP queued for email**.
2. The pass is now **locked**. A label says **via download** or **via email**.

A person with the **DoNotContact** role gets no email. Check for it first, and use **Download** for them.

### Send the same pass again
Tap **Re-download** or **Email again**.

### Give a different pass to someone who already has theirs
1. Tap the lock (**Issued — locked. Click to unlock and reassign.**).
2. Read the box. It starts **Unlock …?** and warns that assigning a new pass will permanently **BURN** the delivered one. A burned pass can never be given to anyone.
3. Tap **OK**, choose the date, tick **Assign**.

Unlocking alone changes nothing. Once the new pass is assigned, the old one cannot be brought back with this page.

### What the volunteer sees
On their own page: **Your Setup Access Pass (SAP) for … is ready. Please print it before you come to playa.** with a **Download your SAP for …** button. Saving it from there does not lock the pass.
`,
      },
      {
        id: "offbook",
        md: `
### Add someone without an account
1. Under **Add off-book person**, type their **Email** and, if you like, **Name (optional)**.
2. Tap **Add**. It is grey until there is an email.
3. You see **Off-book person added**. They appear in **People**.
4. To assign them a pass you must choose a date: **Auto** does not work for them.

Adding the same email again changes the name. When they first sign in with their Burner Profile using that email, the entry and its pass join their account. There is no button here to remove an off-book person.

### Write a note
Type in **Notes** (**Note / exception…**). It saves by itself a moment after you stop.
`,
      },
      {
        id: "pool",
        md: `
### Every Setup Access Pass: All SAPs
Columns **Date**, **Ticket ID**, **Disposition** and **Assignee**. **Disposition** is **unassigned**, **assigned**, **received (download)**, **received (email)** or **burned**.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
### On a phone
The tables are wider than the screen. Swipe sideways to reach **Assign**, **Deliver** and **Notes**. A computer is easier.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
You can look. Uploading, choosing dates, assigning, delivering, adding people and notes are paused.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong with a Setup Access Pass
- **Not SAP-eligible for Auto (first shift Mon-or-later or external SAP). Choose a specific date to override.**: choose a date in **SAP date**, then tick again.
- **No suitable SAP available for Auto — choose a date manually**: pick a date that has passes left.
- **No available SAP for …**: that date has run out. Pick another, or upload more.
- **Off-book assignments need an explicit date**: choose a date.
- **Nothing to unassign (already issued, or not assigned)**, **SAP was just issued elsewhere**, **SAP is not assigned (already issued or unassigned)**: someone else changed it. Reload the page.
- **SAP is not assigned (unassigned or burned)**, **SAP not available for download**: that pass is no longer theirs. Reload.
- **No email on file for this person**: use **Download**.
- **SAP file not found on disk**: tell the Census tech people.
- **Busy — try again**: wait a moment and repeat.
- **Valid email required**: check the email address.
- **Could not read PDF**, **File too large** (the limit is 100 MB), **Upload failed**: check the file and upload again.
- **No event dates configured**: set the event's days on [Dates](/dates) first. See [dates](help:dates.list).

### How you get back here
Open the menu (☰, top left) and tap **SAPs**, under **Admin setup**.
`,
      },
    ],
  },
  {
    id: "admin.printing",
    screens: ["/printing"],
    task: "Admin tools",
    title: "Printing labels and shift sheets",
    who: "admin",
    related: ["people.volunteers", "admin.qr-codes"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Other people's.** The printouts carry volunteers' names and schedules, and the user labels carry passcodes. Treat every page as private.

### What this screen is for
**Printable PDFs generated from live signup data. Each link opens the current version — print as close to the shift as possible.** Making a printout changes nothing and emails nobody.
`,
      },
      {
        id: "screen",
        md: `
### Labels
- **User Labels**: **One label per volunteer with their schedule and Census secret (Avery 5523)**
- **Sampling Bags**: **Sampling bag labels — gate lanes plus airport/BxB (Avery 5523)**
- **Data Wiz**: **Data Entry Wiz station labels**

### Shift Rosters
- **Gate Sampling p1**: **One roster page per gate shift: samplers by experience score, lane and clicker tallies**
- **Gate Sampling p2**: **Companion page per gate shift: meal timing estimates, checklist, and notes**
- **Airport Sampling**: **One page per airport shift: roster, checklist, clicker/interval/planes, meal timing**
- **Data Entry**: **One page per data entry shift: roster, checklist, pouches completed**
- **Lab Hosts**: **One page per Lab Host and Pop Up Lab Host shift, each with its checklist**
- **Daily Rosters**: **One page per day covering setup, strike, trainings, and other larger shifts**
- **Small Shifts**: **Whole-burn list of shifts staffed by one or two people, with open slots**
- **Check-In**: **Volunteers grouped by their first shift date — "initial next to your name"**
`,
      },
      {
        id: "steps",
        md: `
### Print one
1. [Open Printing](/printing).
2. Tap the printout you want. It opens as a PDF in a new tab. A big one can take a while.
3. Print from your browser or PDF viewer. For labels, load Avery 5523 sheets.
4. Close the tab.

A printout does not update itself. Make a new one after shifts change.
`,
      },
      {
        id: "labels",
        md: `
### What is on a user label
There is a label for **every** volunteer, ten to a page. People with shifts come first, then the rest, each group by last name.

- Playa name, and last name if it is not part of the playa name.
- Their **Census secret**: their passcode in a disguised form.
- **Online survey:** and its address.
- Their shifts from the Wednesday of build week on. With ten or more, eight are listed, then **You have … more shifts not listed.**
- **Printed at …** and the time, or **New On Playa Volunteer**.
- A red pointing hand: has not signed the Behavioral Standards.
- A bus: still needs a training.
- A green star: passed the online test-out.

> A label can let someone sign in as that volunteer on a Census tablet. Hand each label to its owner only, and destroy spares.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰, top left) and tap **Printing**, under **Admin setup**.
`,
      },
    ],
  },
  {
    id: "admin.qr-codes",
    screens: ["/qr-codes"],
    task: "Admin tools",
    title: "QR codes",
    who: "admin",
    related: ["admin.qr-editor", "admin.printing"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
These codes are shared by all of Census. They are not about one person.

### What this screen is for
**Create QR codes for calendar events, links, WiFi, and plain text. Designate one for the home page or the downloadable slot.**
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- The **QR Codes** picture heading and the words above.
- **New QR code**. See [how to make or change a code](help:admin.qr-editor).
- The table, newest first. With no codes it says **No QR codes yet — create one.**

### The columns
- **Type**: Calendar, Link, Wifi or Text.
- **Year**, **Date**, **Time**, **Subject**: the event's details, or a dash.
- **Filename**: the name of the file when you download it.
- **Purpose**: two marks, **Home** (**Show on Home page**) and **Download** (**Public downloadable QR**). A filled mark is on.
- **Actions**: download, copy link, edit (pencil) and delete (bin).
`,
      },
      {
        id: "steps",
        md: `
### Mark a code
Tap **Home** or **Download** on its row. It is saved at once. Only one code can hold each mark, so it leaves the one that had it. One code holds one mark at a time. Tap a filled mark to clear it.

The mark is saved and shown in this list. To see what visitors get, look at the [Home page](/home).

### Download a code
1. Tap the download arrow on the row.
2. Choose **PNG — Web (512 px)**, **PNG — 2 in (600 dpi)**, **PNG — 6 in (600 dpi)** or **SVG (vector)**.

### Copy the public link
1. Tap the chain link (**Copy public image link**).
2. You see **Link copied**.

> Share a code's link only with the people the code is meant for.

### Delete a code
1. Tap the bin.
2. A box asks **Delete "…"?** Tap **OK**.

The row goes, and its public link says **Not found**. Copies you printed or downloaded still scan as before. There is no undo button here. See [change history](help:admin.change-history).
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
You can look and download. Making, changing, marking and deleting are paused.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰, top left) and tap **QR Codes**, under **Admin setup**.
`,
      },
    ],
  },
  {
    id: "admin.qr-editor",
    screens: ["dialog:qr-editor"],
    task: "Admin tools",
    title: "Make or change a QR code",
    who: "admin",
    related: ["admin.qr-codes"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
The code is shared by all of Census.

### What is in the window
The window is titled **New QR code** or **Edit QR code**.

- **Calendar**, **Link**, **WiFi**, **Text**: the kind of code. **Changing the kind clears what you typed** and fills in that kind's starting values.

**Calendar** adds an event to the scanner's calendar:
- **Title**: starts as **Fill out your Burning Man Census**.
- **Date**: starts as the first Thursday after the burn.
- **Time (Pacific)**: starts at 11:00.
- **Duration (min)**: starts at 30.
- **Reminder (min before)**: starts at 5.
- **Location (plain text or URL)**: starts as the survey link.
- **Description**: **Optional. A URL can go here.**

**Link** has **URL** (starts as the survey link). **Text** has **Text**.

**WiFi** joins a network:
- **SSID**: the network's name.
- **Password**: grey when **Encryption** is **None**.
- **Encryption**: **WPA/WPA2**, **WEP** or **None**.
- **Hidden network**: tick if the network does not show its name.

**Styling**:
- **Foreground**, **Background**: the two colours.
- **Border**: **With border** or **No border**.
- **Census logo**: on to start.

Then:
- **Filename (download name)**: **Must be unique. No extension needed.** It is filled in for you until you type your own.
- **Upload an existing QR to decode & edit**: reads a picture of a code and fills in the fields.
- **Preview**: how the code will look. It says **Fill in fields** until there is enough.
- **Cancel** and **Create** (or **Save**). The last is grey while the filename is empty, and says **Saving…** while working.
`,
      },
      {
        id: "steps",
        md: `
### Make a code
1. [Open QR Codes](/qr-codes) and tap **New QR code**.
2. Pick the kind first, then fill in its fields.
3. Choose the styling and check the **Filename**.
4. Scan the **Preview** with a phone to test it.
5. Tap **Create**. You see **Created**.

### Change a code
1. Tap the pencil on its row.
2. Change what you need and tap **Save**. You see **Saved**.

The public link stays the same and then shows the new content, within about five minutes. **Codes already printed or downloaded do not change.**

### Start from a picture of a code
1. Tap **Upload an existing QR to decode & edit** and choose the picture.
2. You see **Decoded — edit and save to add it to the registry**. The styling returns to black on white, with a border and no logo.
3. Check the fields, give a filename, and save.

> **Cancel**, or tapping outside the window, throws away what you typed without asking.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Filename is required**, **That filename is already in use**: type a different name.
- **Link is required**, **Text is required**, **WiFi SSID is required**: fill in that field.
- **Calendar title, date and time are required**: fill in all three.
- **Could not read image**, **No QR code found in image**: use a clearer picture.
- **File too large** (the limit is 10 MB), **Upload failed**: use a smaller picture or try again.

### How you get back here
[Open QR Codes](/qr-codes), then **New QR code** or the pencil.
`,
      },
    ],
  },
  {
    id: "admin.tablets",
    screens: ["/provision-tablet"],
    task: "Admin tools",
    title: "Set up a Census tablet",
    who: "admin",
    related: ["admin.tablet-scan", "general.shared-tablet"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
This is about a **device**, not a person.

### What this screen is for
It makes a device a trusted Census tablet, or a data entry laptop. This is called provisioning.
`,
      },
      {
        id: "effects",
        md: `
### What provisioning changes on the device
- The sign-in screen offers a **passcode**, and no Burner Profile sign-in.
- It signs people out after 5 minutes without use.
- Census treats it like an on-site tablet. For example, people must agree to the Behavioral Standards first, and some things, such as check-in around the start of a shift, can be done without signing in.
- Logs and check-in history show its tablet number.
- A data entry laptop can also key in surveys.

> Only provision devices that Census controls. Do not provision your own phone unless you know your passcode, and unprovision it when you finish.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
**Provision a tablet**:
- **Tablet number (e.g. C-07)**: **The number on the tablet's sticker. Logs and check-in history show it.** Letters, digits and dashes, up to 16. It is saved in capitals. Anything else is ignored without a warning, and the device gets a random name.
- **Data entry laptop (survey keying works only on these)**: tick for a laptop used to key surveys.
- **Generate code**, then **Generate new code**: makes a QR code.
- The code, with **Expires in …** counting down from 10 minutes.
- **This code expired. Generate a new one for the next tablet.** when time runs out.

**This device**: about the device in your hand now.
- **Provision this device** or **Unprovision this device**. It says **Checking…** first.
`,
      },
      {
        id: "steps",
        md: `
### Set up another tablet with a code
1. On your own device, [open Provision Tablet](/provision-tablet).
2. Type the **Tablet number**. Tick the laptop box only for a data entry laptop.
3. Tap **Generate code**.
4. With the new tablet's camera, scan the code and open the link.
5. The tablet shows **This tablet is provisioned.** See [what the tablet shows](help:admin.tablet-scan).
6. For the next tablet, change the number and tap **Generate new code**. Each code works once.

### Set up the device you are on
1. On that device, sign in and open this page.
2. Type the **Tablet number**.
3. Tap **Provision this device**. There is no second question.
4. The words change to **This device is a trusted tablet — it can use passcode sign-in.**

### Undo it
1. On **that** device, sign in as a person who holds the **Admin** role. A provisioned device asks for a passcode.
2. Open this page and tap **Unprovision this device**. There is no second question.

Clearing the browser's cookies and site data on the device also removes it. There is no list of provisioned devices, and no way here to remove one from somewhere else. A device stays trusted for 400 days unless removed. If a tablet is lost, tell the Census tech people.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
**Generate code**, **Provision this device** and **Unprovision this device** are paused. A code made earlier can still be scanned until it expires.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **Failed (…)** or **Could not generate a code.**: check the connection and try again.
- **Could not update this device.**: try again.

### How you get back here
Open the menu (☰, top left) and tap **Provision Tablet**, under **Admin setup**.
`,
      },
    ],
  },
  {
    id: "admin.tablet-scan",
    screens: ["/provision"],
    task: "Admin tools",
    title: "This tablet is being set up",
    related: ["admin.tablets", "general.shared-tablet"],
    blocks: [
      {
        id: "page",
        md: `
### Whose record
None. This page is about the device you are holding.

### What this page is for
It opens when a tablet scans a setup code. It makes the tablet a trusted Census tablet by itself. You tap nothing to start it.

### What you see
- **Provisioning this tablet…**: wait a moment.
- **This tablet is provisioned.**: it worked.

### Next steps
1. Install the app: open your browser menu and choose **Install** or **Add to Home Screen**.
2. Open the installed app and sign in with a passcode. **Go to sign-in** takes you there. See [how to sign in](help:account.sign-in).

### If it did not work
- **No provisioning code found in this link. Re-scan the QR code.**
- **This provisioning code is invalid, already used, or expired.**
- **Provisioning failed. Ask an admin for a new QR code.**
- **Network error. Make sure the tablet is online and try again.**

Each code works once and expires quickly. Ask a person with the **Admin** role for a new code and scan it.

### How you get back here
Scan a new setup code with the tablet's camera.
`,
      },
    ],
  },
  {
    id: "lead-shifts.answers",
    screens: ["/lead-shifts"],
    task: "Lead shifts",
    title: "Say which lead and driver shifts you can do",
    who: "signed-in",
    related: ["lead-shifts.schedule"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose record
**Yours.** These are your own answers.

### What this screen is for
Census asks some people which lead or driver shifts they can work. You answer here, before shifts are given out.
`,
      },
      {
        id: "not-asked",
        when: "!lead-round",
        md: `
### Nothing to do here
You have not been asked to lead or drive. The page says **Nothing to answer right now. If you've been asked to lead or drive, your shifts show up here once they're set up.** To sign up for ordinary shifts, go to [Shifts](/shifts). See [browsing shifts](help:shifts.browse).
`,
      },
      {
        id: "screen",
        when: "lead-round",
        md: `
### What is on the screen, top to bottom
- The **Lead shifts** picture heading.
- **Mark every shift: Preferred, Only if needed, or Can't do. Answers save as you go and you can change them until we schedule.** followed by how many you have answered.
- Your shifts, grouped by day. **Date to be set** means the day is not fixed yet.
- On each shift: the job, the shift's name, the time, and three buttons.

You are shown lead shifts if Census has invited you, and driving shifts if you are a Census Driver. A job that needs a role you do not hold is not shown. Past and canceled shifts are not shown.
`,
      },
      {
        id: "steps",
        when: "lead-round",
        md: `
### Answer
1. [Open Lead shifts](/lead-shifts).
2. On each shift, tap **Preferred**, **Only if needed** or **Can't do**.
3. It saves at once. The button stays lit and the count goes up. There is no Save button.

Tap another button to change your answer. Tap the lit button again to clear it.

**Answering does not sign you up.** Someone gives out the shifts later. When they publish, you are added and sent one email, **Census: your lead shifts (…)**, with a calendar file. Your shifts then show on [Shifts](/shifts) with the **My Shifts** filter on.

If you cannot do a shift you were given, take yourself off it. See [how to remove a shift](help:shifts.remove).
`,
      },
      {
        id: "empty",
        when: "lead-round",
        md: `
### If there is nothing to answer
The page says **Nothing to answer right now. If you've been asked to lead or drive, your shifts show up here once they're set up.** Come back later.
`,
      },
      {
        id: "on-playa",
        when: "lead-round & on-playa",
        md: `
### On playa
This is done online before the event. The menu here does not list **Lead shifts**.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
You can see your shifts. Answers cannot be saved until read-only mode is off.
`,
      },
      {
        id: "problems",
        when: "lead-round",
        md: `
### If it will not work
- **That shift isn't on your list**: the list has changed. Reload the page.
- **Bad answer**: reload and try again.
- A button jumps back after you tap it: the answer did not save. Read the red message and try again.

### How you get back here
Open the menu (☰, top left) and tap **Lead shifts**.
`,
      },
    ],
  },
  {
    id: "lead-shifts.schedule",
    screens: ["/lead-shifts", "/results"],
    task: "Lead shifts",
    title: "Give out lead and driver shifts",
    who: "admin | form-editor",
    related: ["lead-shifts.answers"],
    blocks: [
      {
        id: "whose",
        md: `
### Whose records are these?
**Other people's**: their answers, their past work and their shifts. Treat them as private.

### What this screen is for
See who can do each lead and driver shift, draft who gets it, then publish.

### Where it is
- [Lead shifts](/lead-shifts), tab **Schedule**. The other tab, **My answers**, is your own. See [your answers](help:lead-shifts.answers).
- [Results](/results), with **Lead shifts: preferences and schedule** chosen.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- **Assignments are drafts until you publish. Publishing adds everyone to their shifts and sends each person one email.**
- **No upcoming lead or critical shifts yet.** when there are none.
- Shifts grouped by day, one box for each job in each shift.
- In each box: the job, shift and time; **… of … filled**, with **(… drafted)**. The count is orange while places are open.
- Name labels: people already signed up, and drafted people marked **(draft)**.
- A table of people who were asked and are not yet on it.

### The columns
- **Who**: the volunteer.
- **Answer**: **Preferred**, **Only if needed**, **Can't do** or **No answer**.
- **Done before**: how many times they have worked this job on playa, such as **2×**.
- **This round**: how many of these shifts they already have or are drafted for. A warning sign with **overlaps another shift** means a time clash.

**Preferred** people come first, then **Only if needed**, **No answer** and **Can't do**. Within each, the most experienced come first.
`,
      },
      {
        id: "view-only",
        when: "!admin",
        md: `
### What you can do
You can read everything here. Only a person with the **Admin** role can assign and publish.
`,
      },
      {
        id: "assign",
        when: "admin",
        md: `
### Draft an assignment
1. Find the shift and the person.
2. Read **Answer**, **Done before** and **This round**.
3. Tap **Assign**. They appear as **(draft)**. It is saved at once, but they are not on the shift and see nothing yet.

The app does not stop you: you can draft someone who answered **Can't do**, has a time clash, or would overfill the job.

### Remove a draft
Tap the x on the **(draft)** label.
`,
      },
      {
        id: "publish",
        when: "admin",
        md: `
### Publish
> **Publish** sends **every** draft on the page, including drafts made by other schedulers. Look through all of them first.

1. Tap **Publish … drafted**. It is grey when there are no drafts.
2. A box asks **Add all … drafted assignments and email each person once?** Tap **OK**.
3. A box on the page says **Added … shifts for … people.** Lines below list anything skipped or needing a look.

What happens:
- Each person is added to their shifts.
- Their arrival date may be set for them, for shifts on or before opening Sunday.
- Each gets one email, **Census: your lead shifts (…)**, with a calendar file. People who turned email off or hold **DoNotContact** get none. Past shifts are left out of it.

Only a canceled shift or an exclusion stops an assignment. A full shift, a time clash, or a missing role or training does not.

### Undo
There is no undo for publishing. Take a person off on the shift's page. See [how to remove someone](help:shifts.remove). The email cannot be called back.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
### Read-only mode
You can look. Drafting and publishing are paused.
`,
      },
      {
        id: "problems",
        md: `
### If something goes wrong
- **FormEditor or admin required**: you may not open this schedule.
- **Admin required**: only a person with the **Admin** role can assign or publish.
- A skipped line, such as **Shift is canceled; cannot add volunteers.** or **This volunteer is excluded from this shift.**: that draft stays. Remove it with its x. The numbers in front identify the person and the place.
- **… arrival date not set**: they were added. Set their arrival date on their page.
- **… email not queued**: they were added but not emailed. Tell them yourself.

### How you get back here
Open the menu (☰, top left), tap **Lead shifts**, then the **Schedule** tab.
`,
      },
    ],
  },
];
