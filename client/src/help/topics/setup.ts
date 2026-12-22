// Written by scripts/help-copy.ts; editing by hand is fine too.
import type { IHelpTopic } from "../types";

export const SETUP_TOPICS: IHelpTopic[] = [
  {
    id: "categories.list",
    screens: ["/shifts/categories"],
    task: "Setting up shifts",
    title: "Shift categories",
    who: "admin | perm:shift_setup:update",
    related: ["categories.edit", "categories.delete", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This is shared setup, not anyone's own record. A change here affects every volunteer who looks at these shifts.

### What this screen is for
Categories group shift types. Each category belongs to a department. Shift types in a category of the **Training** department are treated as trainings.
`,
      },
      {
        id: "drafts",
        md: `
### Nothing here changes at once
Creating, changing or deleting saves a **draft**. Everyone keeps seeing the old version until the draft is published on [Drafts](/drafts). See [how to publish a draft](help:drafts.review).
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- A blue notice, only when changes are waiting: **Unpublished draft: … (saved by …).** or **… unpublished drafts here.** **Review** opens [Drafts](/drafts). The table below shows what is published, not what is waiting.
- **Create shift category**: opens a window. See [how to create or change a category](help:categories.edit).
- Search (magnifying glass) and filter buttons above the table. The filter is **Department**.
- The table: **Name**, **Department** (a coloured label) and **Actions**. It starts sorted by name. Tap a column heading to sort by it.
- **•••** under **Actions**: **Update shift category** and **Delete shift category**. See [how to delete a category](help:categories.delete).
- **Rows per page**, under the table.
- **Sorry, no matching records found**: there are no categories, or none match your search or filter.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
On a phone each row is shown as a card. **•••** is on the card.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. You can look, but nothing can be saved or published. The banner at the top says why.
`,
      },
      {
        id: "back-admin",
        when: "admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Admin setup**, tap **Shifts**, then **Categories**.
`,
      },
      {
        id: "back-editor",
        when: "!admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Tools**, tap **Categories**.
`,
      },
    ],
  },
  {
    id: "categories.edit",
    screens: ["dialog:category-create", "dialog:category-update"],
    task: "Setting up shifts",
    title: "Create or change a shift category",
    who: "admin | perm:shift_setup:update",
    related: ["categories.list", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This is shared setup. Renaming a category, or moving it to another department, affects every shift type in it.
`,
      },
      {
        id: "fields",
        md: `
### What is in the window
- **Name** (needed).
- **Department** (needed). The list holds only departments that some category already uses. You cannot type a new one here.
- **Cancel**, and **Create shift category** or **Update shift category**.
`,
      },
      {
        id: "steps",
        md: `
### Create one
1. On [Shift categories](/shifts/categories), tap **Create shift category**.
2. Type the **Name** and choose the **Department**.
3. Tap **Create shift category**. You see "… category saved as a draft. Publish it from Drafts." and the window closes. The table does not show it yet.
4. Publish it on [Drafts](/drafts). See [how](help:drafts.review).

### Change one
1. Tap **•••** on its row, then **Update shift category**.
2. Change the name or department, then tap **Update shift category**.
3. Publish it on [Drafts](/drafts).

### What happens when it is published
- Nobody is emailed, and nobody is added to or removed from any shift.
- Moving a category into or out of **Training** changes whether its shift types are treated as trainings.

### Undo
- **Cancel** or the **X** saves nothing.
- Before publishing: tap **Discard** on the draft.
- After publishing: change it again and publish again.
- Saving a change again before publishing replaces your earlier draft of that category. Saving a **new** category twice makes two drafts: discard one.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
- **Name is required** or **Department is required**: fill in that box.
- **… category has been added already**: a category has exactly that name. Use another.
- **A name and department are required.** (when publishing): discard the draft and create it again with both filled in.
- **Database error** when publishing: the name is probably taken, perhaps by a category that was deleted earlier. Discard the draft and use a different name.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window, with what you typed still there. Later, open [Shift categories](/shifts/categories).
`,
      },
    ],
  },
  {
    id: "categories.delete",
    screens: ["dialog:category-delete"],
    task: "Setting up shifts",
    title: "Delete a shift category",
    who: "admin | perm:shift_setup:update",
    related: ["categories.list", "types.edit", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This removes a category for everyone.
`,
      },
      {
        id: "steps",
        md: `
### If the category still has shift types
The window says "To delete …, this category must be removed from the following types:" with a link to each type.

**Do not tap Delete shift category here.** The button works, but the draft it saves cannot be published: you get **This category still has shift types. Move or delete them first.**

1. Tap a type's name.
2. Choose another **Category** and tap **Update shift type**.
3. Do the same for every type listed, and publish those changes on [Drafts](/drafts).
4. Come back and delete the category.

### If it has none
1. The window asks "Are you sure you want to delete … category?".
2. Tap **Delete shift category**. You see "… category delete saved as a draft. Publish it from Drafts."
3. Publish it on [Drafts](/drafts). Until then nothing changes.

### Undo
- **Cancel** or the **X** does nothing.
- Before publishing: **Discard** the draft.
- After publishing: it cannot be brought back in the app, and its name may not be usable again.

The list of types in this window shows what is published. A type whose category you changed stays listed until you publish that change.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, on [Shift categories](/shifts/categories), tap **•••**, then **Delete shift category**.
`,
      },
    ],
  },
  {
    id: "positions.list",
    screens: ["/shifts/positions"],
    task: "Setting up shifts",
    title: "Shift positions",
    who: "admin | perm:shift_setup:update",
    related: ["positions.edit", "positions.delete", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This is shared setup. A position is one job on a shift, and one position can be used by many shift types. A change to it affects all of them.

A position is not a role. A role is something a volunteer holds.
`,
      },
      {
        id: "drafts",
        md: `
### Nothing here changes at once
Creating, changing or deleting saves a **draft**. Everyone keeps seeing the old version until it is published on [Drafts](/drafts). See [how to publish a draft](help:drafts.review).
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- A blue notice when changes are waiting. **Review** opens [Drafts](/drafts).
- **Create shift position**: opens a new page. See [how to create or change a position](help:positions.edit).
- A search button (magnifying glass).
- The table: **Name** and **Actions**, sorted by name. Tapping a name does not open it.
- **•••** under **Actions**: **Update shift position** and **Delete shift position**. See [how to delete a position](help:positions.delete).
- **Rows per page**, under the table.
- **Sorry, no matching records found**: no positions, or none match your search.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
On a phone each row is shown as a card. **•••** is on the card.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. You can look, but nothing can be saved or published. The banner at the top says why.
`,
      },
      {
        id: "back-admin",
        when: "admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Admin setup**, tap **Shifts**, then **Positions**.
`,
      },
      {
        id: "back-editor",
        when: "!admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Tools**, tap **Positions**.
`,
      },
    ],
  },
  {
    id: "positions.edit",
    screens: [
      "/shifts/positions/create",
      "/shifts/positions/update/[positionId]",
    ],
    task: "Setting up shifts",
    title: "Create or change a shift position",
    who: "admin | perm:shift_setup:update",
    related: ["positions.list", "types.add-position", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This is shared setup. Publishing a change applies it to every shift that uses the position, including shifts people are already signed up for. **Nobody is emailed, moved or removed.**
`,
      },
      {
        id: "fields",
        md: `
### What is on the page, top to bottom
- **Shift positions** (link back to the list), then **Create shift position** or **Update shift position**.
- On a change: a blue notice if a draft of this position is waiting.
- **Name** (needed). Each shift time also keeps its own **Alias** for the position, and volunteers see the Alias. Renaming a position here does not rename those. To change what people see on a shift, change the Alias on [the shift type](help:types.update-time).
- **Critical**: the shift needs this filled. A volunteer must tick a box to drop it, and the volunteer coordinators are emailed when someone leaves it.
- **Lead**: whoever holds this position on a shift counts as a lead of that shift, with a lead's rights on it.
- **Role**: **None**, or the role a volunteer must hold to take this position. An Admin adding someone without it gets a warning and can still add them. People already signed up stay.
- **Hidden from role**: **None**, or a role. Volunteers who hold it do not see this position and cannot be added to it. People already signed up stay.
- **Prerequisite**: **None**, or a category from the **Training** department. The sign-up window then asks for a training of that kind before the shift. It is a warning, not a lock. A new training category must be published before it shows here.
- **Start time offset** and **End time offset**: numbers, in minutes. They are shown on the shift type. They do not move the times of any shift.
- **Details**: the description of the job, with formatting tools.
- **History** (on a change only): earlier versions of **Details**. Pick one in **Version history** and tap **Use this version**; it goes into the box and still has to be saved and published.
- **Cancel**, and **Create shift position** or **Update shift position**.
`,
      },
      {
        id: "steps",
        md: `
### Create one
1. On [Shift positions](/shifts/positions), tap **Create shift position**.
2. Fill in the boxes.
3. Tap **Create shift position**. You see "… position saved as a draft. Publish it from Drafts." and go back to the list. It is not in the list yet.
4. Publish it on [Drafts](/drafts). Only then can you [add it to a shift type](help:types.add-position).

### Change one
1. Tap **•••** on its row, then **Update shift position**.
2. Change what you need, then tap **Update shift position**. You see "… shift position saved as a draft. Publish it from Drafts."
3. Publish it on [Drafts](/drafts).

The page always opens with the **published** values, even when a draft is waiting. Saving again replaces that draft, so make all your changes again.

**Cancel** and leaving the page save nothing, and you are not asked first.

### Undo
Before publishing, **Discard** the draft. After publishing, change it back and publish again.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
- **Name is required**: fill in the name.
- **… position has been added already**: the name is taken, perhaps by a deleted position. Use another.
- **A name is required.** (when publishing): discard the draft and save it again with a name.
- **Database error** when publishing: check that the two offsets are plain numbers and the name is not used twice.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the page with your changes still there. Later, open [Shift positions](/shifts/positions).
`,
      },
    ],
  },
  {
    id: "positions.delete",
    screens: ["dialog:position-delete"],
    task: "Setting up shifts",
    title: "Delete a shift position",
    who: "admin | perm:shift_setup:update",
    related: ["positions.list", "types.remove-position", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This removes a position for everyone.
`,
      },
      {
        id: "steps",
        md: `
### If a shift type still uses it
The window says "To delete …, this position must be removed from the following types:" with a link to each, and **Delete shift position** is greyed out. Open each type, [remove the position](help:types.remove-position), tap **Update shift type**, publish on [Drafts](/drafts), then come back.

### If nothing uses it
1. The window asks "Are you sure you want to delete … position?".
2. Tap **Delete shift position**. You see "… position delete saved as a draft. Publish it from Drafts."
3. Publish it on [Drafts](/drafts). If a shift type started using it in the meantime, you get **This position is still used by shift types. Remove it from them first.**

### Undo
- **Cancel** or the **X** does nothing.
- Before publishing: **Discard** the draft.
- After publishing: it cannot be brought back in the app, and its name cannot be used again.

A deleted position can still be offered in a shift type's **Add position** list. Do not pick it: its places would be counted, but the shift page would not show it.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, on [Shift positions](/shifts/positions), tap **•••**, then **Delete shift position**.
`,
      },
    ],
  },
  {
    id: "types.list",
    screens: ["/shifts/types"],
    task: "Setting up shifts",
    title: "Shift types",
    who: "admin | perm:shift_setup:update",
    related: ["types.edit", "types.delete", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This is shared setup. A shift type is one kind of shift, with its positions and all of its dates and times. A change affects every volunteer on those shifts.
`,
      },
      {
        id: "drafts",
        md: `
### Nothing here changes at once
Creating, changing or deleting saves a **draft**. Everyone keeps seeing the old version until it is published on [Drafts](/drafts). See [how to publish a draft](help:drafts.review).
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- A blue notice when changes to shift types are waiting. **Review** opens [Drafts](/drafts).
- **Create shift type**: opens a new page. See [how to create or change a shift type](help:types.edit).
- Search (magnifying glass) and filter buttons. The filter is **Category**.
- The table: **Name**, **Category** and **Actions**, sorted by name. Tapping a name does not open it.
- **•••** under **Actions**: **Update shift type** and **Delete shift type**. See [how to delete a type](help:types.delete).
- **Rows per page**, under the table.
- **Sorry, no matching records found**: no shift types, or none match your search or filter.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
On a phone each row is shown as a card. **•••** is on the card.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. You can look, but nothing can be saved or published. The banner at the top says why.
`,
      },
      {
        id: "back-admin",
        when: "admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Admin setup**, tap **Shifts**, then **Types**.
`,
      },
      {
        id: "back-editor",
        when: "!admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Tools**, tap **Types**.
`,
      },
    ],
  },
  {
    id: "types.edit",
    screens: ["/shifts/types/create", "/shifts/types/update/[typeId]"],
    task: "Setting up shifts",
    title: "Create or change a shift type",
    who: "admin | perm:shift_setup:update",
    related: [
      "types.add-position",
      "types.add-time",
      "types.update-time",
      "drafts.review",
    ],
    blocks: [
      {
        id: "whose",
        md: `
This is shared setup. Publishing a change here affects volunteers who are already signed up. Read **What publishing does to people already signed up**, below.
`,
      },
      {
        id: "before",
        md: `
### Before you save
- The page always opens with the **published** version, even when a draft is waiting. Saving again **replaces** that draft. Earlier changes you do not make again are lost.
- A draft holds the whole shift type as this page had it. If someone changes one of these shifts before you publish, publishing your older draft can put the old values back, even canceling or restoring a shift, and email people again. Publish promptly, and discard old drafts.
- Leaving the page loses what you have not saved. You are not asked first.
- Times keep the positions. Give every time at least one position.
`,
      },
      {
        id: "fields",
        md: `
### What is on the page, top to bottom
**Information**
- **Name** (needed).
- **Category** (needed). A new category must be published before it shows here.
- **Hidden from role**: **None**, or a role. Volunteers who hold it do not see these shifts and cannot be added, even by an Admin. People already signed up stay.
- **Details**: the description, with formatting tools. On a change, **History** shows earlier versions; **Use this version** puts one back in the box, and you still have to save and publish.
- **Core**: saved with the type. Ticking it changes nothing volunteers see.
- **Off playa**: for meetings and other things away from the event. These are not on the [Shifts](/shifts) list. Off playa, volunteers find them on their own schedule page. A publishing window for **All on-playa shifts** does not cover them.
- **Check in by default**: people who sign up are marked checked in straight away.

**Positions**
- **Add position**: see [how to add a position](help:types.add-position).
- One card for each position, to read only: **Position**, **Critical**, **Lead**, **Role**, **Prerequisite**, **Start time offset (min)**, **End time offset (min)**, **Details**. To change these, change [the position itself](help:positions.edit).
- **X** on a card: [remove the position](help:types.remove-position).

**Times**
- **Add time**: see [how to add a time](help:types.add-time).
- One **Time** card for each date and time: **Day**, **Start time**, **End time**, **Meal**, **Instance**, **Notes**, and for each position **Alias**, **Slots** and Census Shift Points (**CSP**).
- The pencil on a card: [change the time](help:types.update-time). The **X**: [remove the time](help:types.remove-time).

At the bottom: **Cancel**, and **Create shift type** or **Update shift type**.
`,
      },
      {
        id: "steps",
        md: `
### Create a shift type
1. First publish any new category and positions it needs.
2. On [Shift types](/shifts/types), tap **Create shift type**.
3. Fill in **Information**.
4. Add at least one position and at least one time. Positions are kept on the times: **a type saved with no times keeps no positions.**
5. Tap **Create shift type**. You see "… type saved as a draft. Publish it from Drafts." It is not in the list yet.
6. Publish it on [Drafts](/drafts).

On this page, removing a position does not take it off times you have already added. Remove those times and add them again.

### Change a shift type
1. Tap **•••** on its row, then **Update shift type**.
2. Make your changes. Nothing is saved yet.
3. Tap **Update shift type**. You see "… shift type saved as a draft. Publish it from Drafts."
4. Publish it on [Drafts](/drafts).
`,
      },
      {
        id: "effects",
        md: `
### What publishing does to people already signed up
- **A time's day, start or end changed**: they are emailed the old and new time with an updated calendar invitation. They can drop the shift without penalty, and not checking in to it does not count against them.
- **A time canceled or restored**: they are emailed. They stay on the shift's list.
- **Name, category, details, meal, notes, instance, position names, Slots or Census Shift Points (CSP) changed**: nobody is emailed.
- **Slots lowered below the number signed up**: nobody is removed. The position shows more people than places, such as 3 / 2.
- **A time or position removed**: the page blocks this while people are on it. It does **not** check again at publishing. Anyone who signed up after you saved is taken off with it, with no email. Check the shift's list just before you publish.
- **Check in by default turned on**: everyone already signed up for any shift of this type, past or coming, is marked checked in. Turning it off does not undo that.
- Nobody is emailed about a shift whose day has passed.
- Email needs the internet, so on playa it can arrive later.

### Undo
- **Cancel** saves nothing.
- Before publishing: **Discard** the draft.
- After publishing: change it back and publish again. Emails already sent cannot be taken back.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
- **Name is required** or **Category is required**: fill it in.
- **… type has been added already**: the name is taken, perhaps by a deleted type. Use another.

These show when you **publish**, not when you save:
- **A name is required.** or **A category is required.**
- **Each time must end after it starts.**
- **Slots must be 1–1000.**
- Census Shift Points: **CSP must be 0–100.**
- **You can't cancel or restore this shift here.**: see [changing a time](help:types.update-time).
- **Database error**: often an **Instance** already used by another shift. Publishing is not all or nothing, so some changes may already be in. Open the type and check, then fix and save again.

A **new** type whose time has an **Instance** already in use can publish with times missing and no error. After publishing a new type, open it and check its times.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the page with your changes still there. Later, open [Shift types](/shifts/types), tap **•••**, then **Update shift type**.
`,
      },
    ],
  },
  {
    id: "types.add-position",
    screens: ["dialog:position-add"],
    task: "Setting up shifts",
    title: "Add a position to a shift type",
    who: "admin | perm:shift_setup:update",
    related: ["types.edit", "positions.edit"],
    blocks: [
      {
        id: "whose",
        md: `
You are changing the shift type. The position goes on **all of its times**.
`,
      },
      {
        id: "fields",
        md: `
### What is in the window
- "Position will be added to all shift times."
- **Position** (needed): published positions. A new one is made on [Shift positions](/shifts/positions) and published first.
- **Critical**, **Lead**, **Role**, **Prerequisite**, **Start time offset (min)**, **End time offset (min)**, **Details**: filled in from the position, to read only.
- "Fields below will apply to all existing times, and they each can be customized."
- **Alias** (needed): the name volunteers see. It starts as the position's name.
- **Slots** (needed): how many places. It starts at 1.
- Census Shift Points, **CSP** (needed): how many the position carries. It starts at 1.
- **Cancel** and **Add position**.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. Choose the **Position**.
2. Check **Alias**, **Slots** and Census Shift Points (**CSP**).
3. Tap **Add position**. You see "… position has been added". **Nothing is saved yet.**
4. Change single times if needed, with the pencil on a time card.
5. Tap **Create shift type** or **Update shift type**, then publish on [Drafts](/drafts).

Nobody is emailed.

**Do not add a position that is already on the type.** The window lets you, and publishing can then fail or overwrite the Alias, Slots and CSP you had.

To undo before saving, tap the **X** on the position's card.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
**Position is required**, **Alias is required**, **Slots is required**, or Census Shift Points missing, **CSP is required**: fill in that box. Slots must be 1 to 1000 and CSP 0 to 100, or publishing fails.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open the shift type and tap **Add position**.
`,
      },
    ],
  },
  {
    id: "types.remove-position",
    screens: ["dialog:position-remove"],
    task: "Setting up shifts",
    title: "Remove a position from a shift type",
    who: "admin | perm:shift_setup:update",
    related: ["types.edit", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This takes the job off **every time** of this shift type.
`,
      },
      {
        id: "steps",
        md: `
### If people are signed up for it
The window says "To remove …, volunteers must be removed from this position in the following times:" with a link to each shift, and **Remove position** is greyed out. Following a link leaves this page, so save other changes first. On each shift, remove the volunteers, then come back.

### If nobody is
1. The window asks "Are you sure you want to remove … position?".
2. Tap **Remove position**. You see "… position has been removed". **Nothing is saved yet.**
3. Tap **Update shift type**, then publish on [Drafts](/drafts). Check the shifts again just before you publish: anyone who signed up in between is taken off with no email.

A position you added since opening the page is removed at once, with no window.

**If this was the only position, the times are left empty.** A time with no positions is hidden from everyone, on the Shifts list and on this page, and is removed the next time the type is saved and published. Add the new position before you remove the old one.

### Undo
Before saving, leave the page. Before publishing, **Discard** the draft. After publishing, [add the position](help:types.add-position) again.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open the shift type and tap the **X** on the position's card.
`,
      },
    ],
  },
  {
    id: "types.add-time",
    screens: ["dialog:time-add"],
    task: "Setting up shifts",
    title: "Add a time to a shift type",
    who: "admin | perm:shift_setup:update",
    related: ["types.edit", "dates.list", "publishing.windows"],
    blocks: [
      {
        id: "whose",
        md: `
You are adding a new date and time to this shift type. Volunteers can sign up for it once it is published.
`,
      },
      {
        id: "fields",
        md: `
### What is in the window
- **Day** (needed): only the days on the Dates page. A missing day has to be [added there](help:dates.edit) first.
- **Start time** and **End time** (needed): 24-hour clock. The end must be later the same day, so a shift cannot run past midnight.
- **Meal**: **None**, **Breakfast before**, **Breakfast after**, **Lunch before**, **Lunch after**, **Dinner before** or **Dinner after**.
- **Instance** (needed): a short label for this one time. It must differ from every other shift's, in every shift type. The window only checks this type. Follow the pattern of the existing ones.
- **Notes**: shown with the shift.
- **Positions**: for each, **Alias**, **Slots** and Census Shift Points (**CSP**). On a type you are changing they start as the position's name, 1 and 1. **Set them before you add the time.**
- **Cancel** and **Add time**.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. Fill in the window.
2. Tap **Add time**. You see "… time has been added". **Nothing is saved yet.**
3. Tap **Create shift type** or **Update shift type**.
4. Publish on [Drafts](/drafts).

Nobody is emailed. Once published it is on the Shifts list, unless a [publishing window](help:publishing.windows) holds it back or it is hidden from that reader. A time with no positions is never shown, so add a position to the type first.

To undo before saving, tap the **X** on the time's card.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
- **Day is required**, **Start time is required**, **End time is required**, **Instance is required**: fill it in.
- **Start time must occur before end time** or **End time must occur after start time**: fix the times.
- **Instance must be unique**: another time in this type uses it.
- **Alias is required**, **Slots is required**, or Census Shift Points missing, **CSP is required**: fill in that box.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open the shift type and tap **Add time**.
`,
      },
    ],
  },
  {
    id: "types.update-time",
    screens: ["dialog:time-update"],
    task: "Setting up shifts",
    title: "Change a time",
    who: "admin | perm:shift_setup:update",
    related: ["types.edit", "types.remove-time", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This is one date and time of a shift type. Changes affect the volunteers signed up for it.
`,
      },
      {
        id: "fields",
        md: `
### What is in the window
- **Day**, **Start time**, **End time**, **Meal**, **Instance**, **Notes**: as when [adding a time](help:types.add-time).
- **Cancel this shift (notifies all assigned volunteers)**: ticked means canceled.
- **Positions**: **Alias**, **Slots** and Census Shift Points (**CSP**) for this time only.
- **Cancel** (closes the window; it does not cancel the shift) and **Update time**.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. Make your changes.
2. Tap **Update time**. You see "… time has been updated". **Nothing is saved or emailed yet.**
3. Tap **Update shift type**.
4. Publish on [Drafts](/drafts).

### When it is published
- New day, start or end: the people on it are emailed the new time. They can drop it without penalty.
- Canceled, or restored: they are emailed. They stay on its list.
- Anything else: no email.
- Fewer **Slots** than people signed up removes nobody.
`,
      },
      {
        id: "cancel",
        when: "admin | perm:shift:cancel",
        md: `
### Canceling
Publishing a tick or untick needs your right to cancel that shift. **Cancel shift** on the shift's own page does it at once, with no draft.
`,
      },
      {
        id: "cancel-no",
        when: "!admin & !perm:shift:cancel",
        md: `
### Canceling
You may edit shift setup but not cancel shifts. If you tick or untick the box, publishing fails with **You can't cancel or restore this shift here.** Leave it as it is, and ask someone who may cancel the shift.
`,
      },
      {
        id: "undo",
        md: `
### Undo
Before saving, leave the page. Before publishing, **Discard** the draft. After publishing, change it back: people are emailed again.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open the shift type and tap the pencil on the time's card.
`,
      },
    ],
  },
  {
    id: "types.remove-time",
    screens: ["dialog:time-remove"],
    task: "Setting up shifts",
    title: "Remove a time from a shift type",
    who: "admin | perm:shift_setup:update",
    related: ["types.update-time", "types.edit"],
    blocks: [
      {
        id: "whose",
        md: `
This deletes one date and time of a shift type. To call a shift off and tell its volunteers, [cancel it](help:types.update-time) instead.
`,
      },
      {
        id: "steps",
        md: `
### If people are signed up
The window says "To remove …, volunteers must be removed from this time in the following positions:" and **Remove time** is greyed out. The link opens the shift; it leaves this page, so save other changes first. Past shifts block it too.

### If nobody is
1. The window asks "Are you sure you want to remove … time?".
2. Tap **Remove time**. You see "… time has been removed". **Nothing is saved yet.**
3. Tap **Update shift type**, then publish on [Drafts](/drafts). Check the shift again just before you publish: anyone who signed up in between is taken off with no email.

A time you added since opening the page is removed at once, with no window.

### Undo
Before saving, leave the page. Before publishing, **Discard** the draft. After publishing, [add the time](help:types.add-time) again.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open the shift type and tap the **X** on the time's card.
`,
      },
    ],
  },
  {
    id: "types.delete",
    screens: ["dialog:type-delete"],
    task: "Setting up shifts",
    title: "Delete a shift type",
    who: "admin | perm:shift_setup:update",
    related: ["types.list", "types.remove-time", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
This removes a kind of shift for everyone.
`,
      },
      {
        id: "steps",
        md: `
### If it still has times or positions
The window says "To delete …, the following must be removed from this type:" and lists **Positions** and **Times**. **Delete shift type** is greyed out.

1. Open the type with **Update shift type**.
2. [Remove every time](help:types.remove-time). Their positions go with them. A time people are on cannot be removed until they are taken off it, past shifts included, which changes their record of shifts.
3. Tap **Update shift type** and publish on [Drafts](/drafts).
4. Come back and delete the type.

To stop new sign-ups without losing anything, consider canceling the shifts instead.

### If it is empty
1. The window asks "Are you sure you want to delete … type?".
2. Tap **Delete shift type**. You see "… type delete saved as a draft. Publish it from Drafts."
3. Publish it on [Drafts](/drafts).

If publishing says **This shift type still has times. Remove them first.** although you see none, the type has a time with no positions. Open **Update shift type**, tap **Update shift type** without changing anything, publish that, then publish the delete.

### Undo
Before publishing, **Discard** the draft. After publishing, the type cannot be brought back in the app, and its name cannot be used again.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, on [Shift types](/shifts/types), tap **•••**, then **Delete shift type**.
`,
      },
    ],
  },
  {
    id: "shifts.edit",
    screens: ["dialog:shift-edit"],
    task: "Setting up shifts",
    title: "Edit one shift",
    who: "admin",
    related: ["shifts.detail", "types.update-time", "drafts.review"],
    blocks: [
      {
        id: "whose",
        md: `
You are changing **one shift**, for everyone on it. The other times of this shift type stay as they are.
`,
      },
      {
        id: "fields",
        md: `
### What is in the window
- **Day**, **Start**, **End**. A day that is not on the Dates page is added there when the change is published.
- A warning, when you move a shift that has people: "Once published, moving it emails the … people on it the new time with an updated calendar invite. They can drop it without penalty, and not checking in to it won't count against them."
- **Notes**.
- For each position: **Slots** (the line under it says how many are filled) and Census Shift Points (**CSP**).
- **Canceled (emails the people on it)**.
- "Name, details, meal and positions are on the shift type.", with a link to [the shift type](help:types.edit).
- **Cancel** and **Save**. **Save** is grey while **Day**, **Start** or **End** is empty.
`,
      },
      {
        id: "steps",
        md: `
### Steps
1. On the shift's page, tap **Edit this shift**.
2. Make your changes.
3. Tap **Save**. You see "Shift saved as a draft. Publish it from Drafts." **The shift has not changed yet and nobody is emailed.**
4. Publish on [Drafts](/drafts). See [how](help:drafts.review).

### When it is published
- New day, start or end: the people on it are emailed, unless you also canceled or restored it.
- Canceled or restored: they are emailed and stay on the list.
- Notes, Slots or Census Shift Points (CSP): no email. Fewer slots than people removes nobody.
- No email for a shift whose day has passed.

The window always opens with the published values. Saving again replaces your earlier draft of this shift. A waiting draft of the **whole shift type** can overwrite this change, or be overwritten by it: publish or discard it first.

To cancel right away, use **Cancel shift** on the shift page. It is not a draft.

### Undo
Before publishing, **Discard** the draft. After publishing, edit it back: a moved or canceled shift emails people again.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
These show when you publish:
- **End must be after start.**
- **dateName is taken by another date.**: the new day could not be added to the Dates page because its name is in use. Add the day there first.
- **This shift time's stored date/time can't be parsed; edit it in the Shift Types form.**: change it on the shift type.
- **Unknown shift time.**: the shift was removed. Discard the draft.
- **Bad fields.**: discard the draft and save again.
- **You can't cancel or restore this shift here.**
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. Nothing can be saved or published.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open the shift from [Shifts](/shifts) and tap **Edit this shift**.
`,
      },
    ],
  },
  {
    id: "drafts.review",
    screens: ["/drafts"],
    task: "Setting up shifts",
    title: "Publish or discard drafts",
    who: "admin | perm:shift_setup:update",
    related: ["types.edit", "shifts.edit", "publishing.windows"],
    blocks: [
      {
        id: "whose",
        md: `
These are changes to shared setup that people have saved, perhaps not you. Read **Saved by** on each one.

### What this screen is for
A change waits here until it is published. Until then everyone sees the old version.
`,
      },
      {
        id: "which-editor",
        when: "!admin",
        md: `
You see drafts of shift categories, positions, types and times. You can publish or discard any of them, whoever saved it.
`,
      },
      {
        id: "which-admin",
        when: "admin",
        md: `
You see every draft: shifts, roles, publishing windows and published forms.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen
- **Nothing waiting.**: there are no drafts.
- One card for each change, newest first, with a title such as **New shift type "…"**, **Position "…"**, **Delete shift category "…"** or **Shift …** (one edited shift).
- **Saved by …**, with the date and time (Pacific).
- What will change. **Deletes it.** means a delete. **Same as what's published.** means nothing would change. Otherwise each line shows a field, the old value struck through, and the new value. **(empty)** means nothing there.
- The field names are short forms. **timeList** is the times and **positionList** the positions, counted from 0. **slots** is Slots and **sapPoints** is Census Shift Points (CSP). Some values are numbers standing for a category or role.
- **Publish** and **Discard** on each card.
`,
      },
      {
        id: "steps",
        md: `
### Publish
1. Read the card: all of the lines, not only the one you expect.
2. Tap **Publish**. There is no "are you sure?". The change happens **at once**, and any emails it causes are sent.
3. You see "… published" and the card goes.

**Publishing order**: a new category before a shift type that uses it, a new position before adding it to a type, and removals before the delete that needs them. Two drafts for the same shifts (a whole type and one shift) can overwrite each other: the one published last wins.

Publishing cannot be undone here. To reverse it, make the change back and publish that.

### Discard
1. Tap **Discard**.
2. Confirm "Discard the draft "…"? This can't be undone."
3. You see "… discarded". Nothing published changes.
`,
      },
      {
        id: "errors",
        md: `
### If publishing fails
The reason shows in a red message that stays until you close it. The draft stays. Fix the cause and publish again, or discard it and make the change anew. See the errors in [shift types](help:types.edit), [one shift](help:shifts.edit), [categories](help:categories.edit) and [positions](help:positions.edit).

A shift type that fails with **Database error** may be partly published. Open it and check.

**Only Admins, form editors and shift editors can see drafts.**: your account cannot use this screen.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. You can read drafts, but not publish or discard them.
`,
      },
      {
        id: "back-admin",
        when: "admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Admin**, tap **Drafts**. A blue notice on a setup screen also has **Review**.
`,
      },
      {
        id: "back-editor",
        when: "!admin",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Tools**, tap **Drafts**. A blue notice on a setup screen also has **Review**.
`,
      },
    ],
  },
  {
    id: "dates.list",
    screens: ["/dates"],
    task: "Setting up shifts",
    title: "The Dates page",
    who: "admin",
    related: ["dates.edit", "dates.delete", "publishing.windows"],
    blocks: [
      {
        id: "whose",
        md: `
These are the event's days, shared by the whole app.

### What this screen is for
It lists each day with its short name. Shift times are chosen from these days.

**Changes here happen at once. There are no drafts.**
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- **Create date**: see [how to add or change a date](help:dates.edit).
- A search button.
- The table: **Date** (year, month, day), **Day** (day of the week), **Name** and **Actions**. It starts sorted by date.
- **•••** under **Actions**: **Update date** and **Delete date**. See [how to delete a date](help:dates.delete).
- **Rows per page**, under the table.
- "When shifts open and close for sign-up is on Publishing.", with a link to [Publishing](/publishing).
`,
      },
      {
        id: "names",
        md: `
### Some names matter
The app looks for these names exactly. Do not reword them.
- **OpenSun**: the day the gates open, used for early entry passes and for setting arrival days.
- **PreWed**: where shift labels start.
- Arrival day choices are only dates named **EarlyThur**, **EarlyFri**, **EarlyMan**, **PreSun**, **PreMon**, **PreTue**, **PreWed**, **PreThur**, **PreFri**, **PreSat**, **OpenSun**, **Mon**, **Tue**, **Wed**, **Thur**, **Fri**, **BurnSat** or **TempleSun**.
`,
      },
      {
        id: "phone",
        when: "phone",
        md: `
On a phone each row is shown as a card. **•••** is on the card.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. You can look, but nothing can be saved.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Admin setup**, tap **Dates**.
`,
      },
    ],
  },
  {
    id: "dates.edit",
    screens: ["dialog:date-create", "dialog:date-update"],
    task: "Setting up shifts",
    title: "Add or change a date",
    who: "admin",
    related: ["dates.list", "types.edit"],
    blocks: [
      {
        id: "whose",
        md: `
A date is shared by everything that uses that day.
`,
      },
      {
        id: "fields",
        md: `
### What is in the window
- **Date** (needed): the calendar day.
- **Name** (needed): the short event name. Each name can be used once.
- **Cancel**, and **Create date** or **Update date**.
`,
      },
      {
        id: "steps",
        md: `
### Add a date
1. On [Dates](/dates), tap **Create date**.
2. Pick the **Date** and type the **Name**.
3. Tap **Create date**. You see "… date has been created". It is saved at once.

Do not make two dates for the same day. The window only checks names.

### Change a date
1. Tap **•••** on its row, then **Update date**.
2. Change it, then tap **Update date**. You see "… date has been updated". It is saved at once.
`,
      },
      {
        id: "effect",
        md: `
### Before you change the calendar day of a date
- Every shift on this date now shows the new day. **Nobody is emailed.**
- Later, when anyone saves and publishes a shift type with a time on this date, the app treats those times as moved and **emails the people on them**.
- To move one shift, do not change the date. Use [Edit this shift](help:shifts.edit).

Renaming a date changes the name shown with its shifts. See [names that matter](help:dates.list).

To undo, change it back with **Update date**. **Cancel** or the **X** saves nothing.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
- **Name is required**: type a name.
- **… date has been added already**: that name is in use.
- **A name and date are required.**: fill in both.
- **Database error**: often a name once used by a deleted date. Use another.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, open [Dates](/dates).
`,
      },
    ],
  },
  {
    id: "dates.delete",
    screens: ["dialog:date-delete"],
    task: "Setting up shifts",
    title: "Delete a date",
    who: "admin",
    related: ["dates.list", "types.remove-time"],
    blocks: [
      {
        id: "whose",
        md: `
This removes a day for the whole app.
`,
      },
      {
        id: "steps",
        md: `
### If shift times use it
The window says "To delete …, this date must be removed from the following shift types:" with a link for each time. **Delete date** is greyed out. Move or remove those times, publish on [Drafts](/drafts), then come back.

### If none do
1. The window asks "Are you sure you want to delete … date?".
2. Tap **Delete date**. You see "… date has been deleted". **It happens at once.**

Only shift times stop a delete. The window does not check arrival days or early entry passes that use the date, so think of those first.

**It cannot be brought back in the app**, and its name may not be usable again. **Cancel** or the **X** does nothing.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
**This date still has shift times. Remove them first.**: someone added a time on this day. Remove it, then delete.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
**Close help** returns you to the window. Later, on [Dates](/dates), tap **•••**, then **Delete date**.
`,
      },
    ],
  },
  {
    id: "publishing.windows",
    screens: ["/publishing"],
    task: "Setting up shifts",
    title: "Publishing: when sign-up opens and closes",
    who: "admin",
    related: ["drafts.review", "dates.list"],
    blocks: [
      {
        id: "whose",
        md: `
This decides when **all volunteers** can see and sign up for shifts.

### What this screen is for
A window says when some shifts open to volunteers and, if you like, when they close. It is separate from drafts: a draft hides a **change** until you publish it; a window hides **shifts** until a date and time.

With no window, a published shift is visible at once.
`,
      },
      {
        id: "screen",
        md: `
### What is on the screen, top to bottom
- A blue notice when a window change is waiting. **Review** opens [Drafts](/drafts).
- **Shifts**, with a short explanation.
- The table of windows: **Shifts** (a shift type, or **All on-playa shifts**), **Dated from**, **Opens** (with **(announced)** once announced), **Closes** (**—** for never) and **Remove**.
- Below it, a row to add one: **Shifts**, **Dated from**, **Opens**, **Closes (optional)** and **Add window**. **Add window** is grey until **Dated from** and **Opens** are filled.
- **Forms**: "Set on each form's edit page. Blank = no limit." A table with **Form** (a link to its edit page), **Status**, **Opens** and **Closes**.
`,
      },
      {
        id: "rules",
        md: `
### What a window does
- It covers shifts of the chosen type, or all on-playa shifts, dated **Dated from** or **any later day**, later years too.
- Times are Pacific.
- Before **Opens**, and after **Closes**, volunteers do not see those shifts on the Shifts list and cannot sign up. They are told "These shifts open for sign-up on … (Pacific)." or "Sign-up for these shifts has closed."
- Admins still see them, and get that message as a warning they can pass.
- People already signed up stay signed up.
- If several windows cover a shift, it is hidden while **any** of them is not yet open or has closed. So a closed window keeps hiding later shifts. Remove it to open them.

### Announcements
When a window opens, one announcement goes to Discord and one to the mailing list, where this server has those set up. The words are on [Emails](/emails). A window whose **Opens** is more than a day in the past announces nothing. Closing is not announced.
`,
      },
      {
        id: "steps",
        md: `
### Add a window
1. Choose **Shifts**.
2. Fill in **Dated from** and **Opens**, and **Closes (optional)** if wanted.
3. Tap **Add window**. You see "New publishing window: saved as a draft. Publish it from Drafts."
4. Publish it on [Drafts](/drafts). Until then it does nothing, so publish **before** the opening time.

### Remove a window
1. Tap **Remove** on its row. There is no "are you sure?".
2. This saves a draft. Publish it on [Drafts](/drafts), or **Discard** it to keep the window.

Once that is published, the shifts it hid can be seen at once, unless another window covers them. A removed window can only be added again.

### Change a window
There is no edit. Remove it and add a new one, and publish both.
`,
      },
      {
        id: "errors",
        md: `
### If something goes wrong
These show when you publish:
- **Close after it opens.**: **Closes** must be later than **Opens**.
- **Need embargoFrom YYYY-MM-DD, releaseAt (and optional closeAt) YYYY-MM-DD HH:mm.**: a date or time is incomplete. Discard and add the window again.
- **Bad id**: the window is already gone. Discard the draft.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
Census is in read-only mode right now. You can look, but nothing can be saved or published.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰, top left). Under **Admin setup**, tap **Publishing**.
`,
      },
    ],
  },
];
