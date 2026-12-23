// Written by scripts/help-copy.ts; editing by hand is fine too.
import type { IHelpTopic } from "../types";

export const FORMS_TOPICS: IHelpTopic[] = [
  {
    id: "forms.fill",
    screens: ["/forms/[formId]"],
    task: "Forms",
    title: "Fill in a form",
    related: ["home.checklist", "account.sign-in"],
    blocks: [
      {
        id: "signed-out",
        when: "!signed-in",
        md: `
> **You are not signed in.** A form needs you to sign in. The app takes you to **Sign in** and brings you back to the form afterwards.

See [how to sign in](help:account.sign-in).
`,
      },
      {
        id: "whose",
        when: "signed-in",
        md: `
### Whose answers are these?
**Yours, always.** The form shows and saves the answers of the person who is signed in. To help someone else, they have to sign in as themselves.
`,
      },
      {
        id: "whose-other",
        when: "admin",
        md: `
> **Opened from another volunteer's checklist?** This screen still shows and saves **your** answers, not theirs. Do not fill it in for them.
`,
      },
      {
        id: "what",
        when: "signed-in",
        md: `
A yearly form, for example the Volunteer Interest Survey. You answer the questions and tap **Submit**. You can change your answers until the form closes.
`,
      },
      {
        id: "screen",
        when: "signed-in",
        md: `
### On the screen, from the top
- The name of the form.
- Sometimes a message. **This form isn't open right now.** means nothing can be saved, and the button at the bottom is greyed out. **You've filled this in. You can change your answers until it closes (date).** means Census already has answers from you.
- An introduction in a box.
- The questions, each in its own box. A red ***** means you must answer it. Smaller text under a question explains it. A box with no place to answer is only information.
- **Submit** the first time, **Save changes** after that.

Some questions appear only after you give a certain answer to an earlier one. If you change that earlier answer, they disappear, and their answers are not saved.

A web address in the text is a link.
`,
      },
      {
        id: "kinds",
        when: "signed-in",
        md: `
### The kinds of question
- A box marked **Your answer**: type. Very long answers are cut off after 5,000 characters.
- Round buttons (one choice, **Yes** or **No**, or **1** to **5**): pick one. You can switch to another, but once picked you cannot go back to none.
- Square boxes: tick as many as apply. Tap again to untick.
- **Other:**: choose it and type your own answer in the line beside it. Typing there chooses it for you. Do not leave the line empty.
- A numbered list with arrows: put the choices in your order, best first. **The order you see at the start is not yet an answer.** Move something with the arrows, or tap **Keep this order** if you like it as it is.
`,
      },
      {
        id: "steps",
        when: "signed-in",
        md: `
### Fill it in
1. Open the menu (☰, top left) and tap **Home**. On your checklist, tap the item with the form's name, then **Fill in …**. See [your checklist](help:home.checklist).
2. Answer the questions.
3. Tap **Submit** at the bottom. **Nothing is saved until you tap it.** If you leave the page first, what you typed is gone.
4. Wait for **Thanks, your answers are saved.** The button now says **Save changes** and the checklist item has a green tick.
`,
      },
      {
        id: "after",
        when: "signed-in",
        md: `
### What happens when you save
- Your answers are saved at once, under your name. No email is sent.
- **Who can read them:** the people who edit forms, and anyone holding a role that this form lists as allowed to see its results. They see your name beside your answers and can download them. Other volunteers cannot.
- Some forms lead to a decision about you, such as a camp placement. You may then be given a role, and you may get an email about it.
`,
      },
      {
        id: "change",
        when: "signed-in",
        md: `
### Changed your mind?
1. Open the form again: your checklist, the form's item, **See or change your answers**.
2. Change what you want and tap **Save changes**. The new answers replace the old ones.

- You can do this until the form closes. After that you cannot change anything, and the item leaves your checklist.
- You cannot delete your answers once saved.
- If the questions were changed since you last saved, saving keeps only your answers to the questions on the screen now.
`,
      },
      {
        id: "problems",
        when: "signed-in",
        md: `
### If it will not work
- **"…" needs an answer.** Answer the question it names. For a list with arrows, move something or tap **Keep this order**.
- **"…": pick one of the choices.** You chose **Other** and typed nothing, or the choices have changed since you answered. Choose again.
- **This form isn't open.** It closed or has not opened. Nothing was saved.
- **Not found**: this form is not meant for you, or it was taken back.
- A page headed **Error**: the form does not exist or is not for you.
- **Database error**: try again in a minute.
`,
      },
      {
        id: "editor",
        when: "form-editor",
        md: `
### Previewing as a form editor
A form that is not published yet opens with **Draft preview: volunteers can't see this yet.** You can try the boxes, but the button is greyed out. The preview shows the last saved version, not changes you have not saved. See [how to edit a form](help:forms.edit).

You can also read a published form that is not meant for you. Saving then answers **Not found**.
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
> Census is in read-only mode right now. You can read the form, but nothing can be saved.
`,
      },
      {
        id: "pink-tablet",
        when: "pink-tablet",
        md: `
### This tablet is shared
- After 5 minutes without a touch it signs you out, and anything you had not saved is gone.
- Sign out when you finish.
- The tablet may have no internet. Tapping a web address in a form offers to email it to you.
`,
      },
      {
        id: "back",
        when: "signed-in",
        md: `
### How you get back here
Open the menu (☰), tap **Home**, then the form's item on your checklist.
`,
      },
    ],
  },
  {
    id: "forms.list",
    screens: ["/forms"],
    task: "Forms",
    title: "See all forms and start a new one",
    who: "signed-in",
    related: ["forms.edit", "forms.answers", "forms.fill"],
    blocks: [
      {
        id: "not-for-you",
        when: "!form-results",
        md: `
This page is for the people who edit forms or read their results. For anyone else it shows a page headed **Error**. Your own forms are on your checklist: open the menu (☰), tap **Home**. See [your checklist](help:home.checklist).
`,
      },
      {
        id: "what",
        when: "form-results",
        md: `
Every yearly form, newest year first. If you can edit forms you see all of them. Otherwise you see the forms whose results you are allowed to read.
`,
      },
      {
        id: "table",
        when: "form-results",
        md: `
### The list
- **Year** and **Form**: the year and the name volunteers see.
- **Status**: **Draft** (not published), **Open** (volunteers can fill it in now) or **Published, not open** (not yet open, or closed). The small line shows when it opens and closes, Pacific time, or **no dates**.
- **View**: opens the form itself. On a draft it says **Preview**, and only form editors can open a draft.
- **Answers**: opens the answers under [Results](/results). Results lists published forms only. For a draft it shows a different form instead, so read the name in the **View** box.
- **No forms yet.** means there is nothing to list.
`,
      },
      {
        id: "edit",
        when: "form-editor",
        md: `
**Edit** opens the form's editor. See [how to write and publish a form](help:forms.edit).
`,
      },
      {
        id: "new",
        when: "form-editor",
        md: `
### Start a new form
1. Scroll to **New form** under the list.
2. **Short name**: small letters, numbers and hyphens only, up to 40. It starts as **vis**. Use the same short name every year for the same kind of form.
3. **Year**: starts at next year.
4. **Title**: the name volunteers see.
5. Tap **Create**. The form is saved at once as a draft, and its editor opens.

If an earlier year has the same short name, the new form copies its introduction, questions and decisions, including the roles the decisions give and who gets emailed. It does **not** copy the opening and closing dates or the three role lists. Check all of these before you publish.

No volunteer sees a draft. **There is no button to delete a form**, so check the short name and year before you tap **Create**.
`,
      },
      {
        id: "problems",
        when: "form-editor",
        md: `
### If it will not work
- **Need slug, year and title**: "slug" means the **Short name**. It has a capital letter, a space or another character that is not allowed, or one of the three boxes is empty.
- **There is already a … form for …**: that short name and year exist. Open it from the list.
- **Forbidden**: you no longer have the right to edit forms.
`,
      },
      {
        id: "read-only",
        when: "read-only & form-editor",
        md: `
> Census is in read-only mode right now. A new form cannot be created.
`,
      },
      {
        id: "back",
        when: "form-results",
        md: `
### How you get back here
Admins: menu (☰), **Forms**. Everyone else who uses this page: follow [Open Forms](/forms), as there is no menu entry.
`,
      },
    ],
  },
  {
    id: "forms.edit",
    screens: ["/forms/[formId]/edit"],
    task: "Forms",
    title: "Write, change and publish a form",
    who: "signed-in",
    related: ["forms.list", "forms.answers"],
    blocks: [
      {
        id: "not-editor",
        when: "!form-editor",
        md: `
Only form editors can change a form. If you reached this screen, nothing you do here is saved.
`,
      },
      {
        id: "whose",
        when: "form-editor",
        md: `
**You are changing the form that everyone it is meant for will see.** Your own answers are not on this screen.
`,
      },
      {
        id: "first",
        when: "form-editor",
        md: `
### Read this first: two kinds of form
- **A draft form** (not published yet): **Save** takes effect at once. Only form editors can see it.
- **A published form**: **Save** does **not** change the live form. Your change waits in [Drafts](/drafts) until someone publishes it there.

The line above the buttons says which one you have.
`,
      },
      {
        id: "top",
        when: "form-editor",
        md: `
### The top of the screen
- A blue box, **Unpublished draft: … (saved by …)**, when changes are waiting. **Review** opens [Drafts](/drafts).
- **Title**: the name volunteers see.
- **Introduction (shown above the questions)**: text with formatting.
- **Opens**: date and time, Pacific. Blank means open as soon as it is published.
- **Closes**: date and time, Pacific. Blank means it stays open.
- **Only for roles**: blank means everyone. Choose roles and only people holding at least one of them can see it, and they are emailed an invitation.
- **Hidden from roles**: anyone holding one of these never sees it, even if invited.
- **Who sees results**: form editors always do. Add roles whose holders should also read the answers, with names.
`,
      },
      {
        id: "questions",
        when: "form-editor",
        md: `
### Each question
- **Question 1**, **Question 2** and so on: the wording.
- **Type**: **Short answer**, **Long answer**, **Pick one**, **Pick any**, **Yes / No**, **1 to 5**, **Rank in order**, or **Text only (no answer)**.
- **Help text (optional)**: the smaller text under the question. For **Text only** the box is called **Text**.
- **Choices**: one per line, at least two. For **Pick one**, **Pick any** and **Rank in order**.
- **Only show if…**: **Always show**, or one choice of an earlier question. Not on the first question.
- **Required**: the person must answer before they can save.
- **Offer "Other: ___"**: adds a write-your-own choice (**Pick one** and **Pick any**).
- The up and down arrows move the question. The trash can removes it. It does not ask first, but nothing changes until you save.
- **Add a question**: adds a **Short answer** at the end.
`,
      },
      {
        id: "decisions",
        when: "form-editor",
        md: `
### Decisions
Things you decide for each person after reading their answers, such as which camp. You make them on the [answers screen](help:forms.answers). This setup is not shown on the form.

- **Add a decision**, then name it in **Decision, e.g. Camp**. The trash can removes the decision.
- **Add a choice** (at least two). For each: **Choice 1** (its name); **Gives role** (the role the person gets, or **None**); **Capacity** (a number to compare against; it never blocks anyone); **Email them** (send an email when this choice is made for someone). The trash can removes the choice.

Removing a decision or a choice does not take back roles already given.
`,
      },
      {
        id: "draft-steps",
        when: "form-editor",
        md: `
### Work on a new form and publish it
1. Change the fields. Tap **Save**. You see **Saved**.
2. Tap **Preview** to see the form as volunteers will. **Save first**: leaving this screen loses changes you have not saved.
3. When it is ready, tap **Publish**. It saves what is on the screen and publishes it at once. There is no second "are you sure?". You see **Published**.

After publishing, volunteers see it from the **Opens** time until the **Closes** time. It appears on their checklists while it is open.

If the form has **Only for roles**, everyone holding one of those roles is emailed an invitation, once each. People given such a role later get it then. An email cannot be taken back. A form for everyone sends no email.
`,
      },
      {
        id: "live-steps",
        when: "form-editor",
        md: `
### Change a form that is already published
1. Make **all** your changes, then tap **Save**. You see **Form saved as a draft. Publish it from Drafts.** Volunteers still see the old version.
`,
      },
      {
        id: "live-publish",
        when: "form-editor & perm:shift_setup:update",
        md: `
### Then publish your draft
Open [Drafts](/drafts), read what changes, and tap **Publish** there. **Discard** throws the draft away instead.
`,
      },
      {
        id: "live-publish--no-drafts",
        when: "form-editor & !perm:shift_setup:update",
        md: `
### Then get it published
Your role cannot open the Drafts page (**Review** shows **You don't have permission to view this page.**). Ask an Admin to publish your draft.

To publish a change yourself: before changing anything, tap **Back to draft**. Volunteers cannot see the form until you publish it again. Then make your changes and tap **Publish**.
`,
      },
      {
        id: "live-warning",
        when: "form-editor",
        md: `
> **The editor always opens on the published version, not on your waiting draft.** Each **Save** replaces the waiting draft with what is on your screen. If you leave, come back and save again, the changes from your earlier draft are lost. Get the first draft published before you come back to make more.

A draft is not checked when you save it. A mistake such as a question with no wording shows up as an error when someone publishes it.
`,
      },
      {
        id: "answers",
        when: "form-editor",
        md: `
### What changes do to answers already given
- Answers stay with the form when you edit it.
- **New wording** of a question: old answers now appear under the new wording.
- **Renaming or removing a choice**: old answers keep the old words and are not counted under the new ones. When the person next saves, they must pick again.
- **Removing a question**: its answers leave the [answers screen](help:forms.answers) and the download at once. When a person next saves, their answer to it is deleted. Adding the question again makes a new, empty one. Download the answers first if you need them.
- **Changing a question's type** can leave old answers that no longer fit.
- **Making a question required**: old answers are not checked until the person saves again.
- **Narrowing who the form is for**: their answers stay, but they can no longer see or change them.
- **Moving Closes later** lets people change their answers again.
`,
      },
      {
        id: "back-to-draft",
        when: "form-editor",
        md: `
### Take a form away
**Back to draft** (on a published form) hides it from volunteers at once, without asking. Answers already given are kept. Changes on your screen that were not saved are dropped.

If a draft of this form is still waiting in [Drafts](/drafts), publishing that draft also publishes the form again. If you do not want that, the draft has to be discarded there.
`,
      },
      {
        id: "problems",
        when: "form-editor",
        md: `
### If it will not work
The message stays until you close it. Nothing was saved.

- **Title can't be blank.**
- **Every question needs its text.**
- **"…" needs at least two choices.** For a question or a decision.
- **"…": "only show if" must point to a choice of an earlier question.** You moved or changed the earlier question. Set **Only show if…** again.
- **Every decision needs a name.**
- **"…": every choice needs a name.**
- **"…": capacity is a whole number.**
- **Forbidden**: you no longer have the right to edit forms.
`,
      },
      {
        id: "read-only",
        when: "read-only & form-editor",
        md: `
> Census is in read-only mode right now. Nothing on this screen can be saved or published.
`,
      },
      {
        id: "back",
        when: "form-editor",
        md: `
### How you get back here
Open [Forms](/forms) and tap **Edit** on the form's line.
`,
      },
    ],
  },
  {
    id: "forms.answers",
    screens: ["/forms/[formId]/answers", "/results"],
    task: "Forms",
    title: "Read the answers, decide and give roles",
    who: "form-results",
    related: ["results.view", "forms.edit"],
    blocks: [
      {
        id: "whose",
        md: `
**Other people's answers, with their names.** Keep them private.
`,
      },
      {
        id: "what",
        md: `
Totals and every answer for one form. Form editors can also record decisions about people.
`,
      },
      {
        id: "totals",
        md: `
### The top of the screen
- **… people have answered.** **See the form** opens the form itself.
- **Decision: …**: one box per decision, counting each choice and **Undecided**. **5 of 10** means 5 chosen against a capacity of 10. It turns red when over. Nothing is blocked.
- One box per question that has fixed choices: how many picked each, and what share of everyone who answered. **(ranked first)** counts only first places. **Other** counts written-in answers.

The totals always count everyone, whatever the filters say.
`,
      },
      {
        id: "filters",
        md: `
### Filters and download
- **Show people who answered**: **Everyone**, or a question. Then **with**: the answer to look for.
- **Decision**: **Any**, or one choice of a decision.
- The filters narrow the table and the download.
- **Download CSV (N)**: saves a spreadsheet file of the N people in the table: their number, playa name, default world name, when they last saved, each decision and each answer. It changes nothing. Share the file only with people who may see these results.
`,
      },
      {
        id: "table",
        md: `
### The table
One line per person, the one who saved longest ago first. Scroll sideways to see all columns.

- **Volunteer**: playa name, or default world name, or a number. Tapping it opens that volunteer's page, which only Admins can read for other people.
- One column per decision, then one column per question.
`,
      },
      {
        id: "reader",
        when: "!form-editor",
        md: `
You can read and download. The decision boxes are greyed out.
`,
      },
      {
        id: "score",
        when: "form-editor",
        md: `
**Score** is the Census involvement score, worked out from the person's shift record. Only form editors see it, and it is also in their download. Tap the heading to put the highest first; tap again to go back.
`,
      },
      {
        id: "decide",
        when: "form-editor",
        md: `
### Record a decision
1. Find the person's line.
2. In the decision's column, pick a choice. **It is saved at once. There is no second "are you sure?".**

What that does:
- The person gets the role that choice gives.
- The roles of the **other** choices of that decision are taken from them, even a role someone gave them by hand.
- If the choice is set to **Email them**, they are emailed, once for that choice. **An email cannot be taken back.** The wording is on [Emails](/emails).
- If the new role invites them to another form, they get that invitation too.

To undo, pick **Undecided** or another choice. The roles change back. An email already sent stays sent, and picking the same choice again sends no second one.
`,
      },
      {
        id: "role-admin",
        when: "admin",
        md: `
### Give a role to several people
1. Tick the box beside each person. The box at the top of the column ticks everyone shown.
2. Choose a **Role**.
3. Read the number on **Add role to N ticked**, then tap it. There is no second "are you sure?".
4. You see **… added to N of M**.

People you ticked stay ticked when you change a filter, even when they are out of sight. Choosing a role that invites people to a form sends them the invitation. To undo, take the role off each person under [Roles](/roles).
`,
      },
      {
        id: "role-not-admin",
        when: "form-editor & !admin",
        md: `
The tick boxes and **Add role to N ticked** show for you, but only an Admin can give roles. Tapping it answers **Admin role required** (or **Super admin role required**). Ask an Admin, or use a decision that gives a role.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- A page headed **Error**: you may not see this form's results, or the form does not exist.
`,
      },
      {
        id: "problems-editor",
        when: "form-editor",
        md: `
- **They haven't answered this form.** Reload the page.
- **Unknown decision.** or **Unknown choice.** The form was changed while you were looking. Reload the page.
`,
      },
      {
        id: "read-only",
        when: "read-only & form-editor",
        md: `
> Census is in read-only mode right now. Decisions and roles cannot be changed. Reading and downloading still work.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open [Results](/results) from the menu and choose the form under **View**.
`,
      },
    ],
  },
  {
    id: "results.view",
    screens: ["/results"],
    task: "Results",
    title: "Find results",
    who: "signed-in",
    related: ["forms.answers"],
    blocks: [
      {
        id: "nothing",
        when: "!form-results",
        md: `
**No results for you to see yet.** To read a form's answers, a form editor has to add one of your roles under **Who sees results** on that form.
`,
      },
      {
        id: "what",
        when: "form-results",
        md: `
**Other people's answers, with their names.** One page for results: the **View** box chooses what you see. Choosing saves nothing.
`,
      },
      {
        id: "view",
        when: "form-results",
        md: `
### Steps
1. Open the menu (☰, top left) and tap **Results**.
2. Tap **View** and choose. Each published form you may read is listed as **year, title: answers, decisions, ranking**, newest year first. The first one opens by itself.
3. The answers appear under the box. See [how to read them](help:forms.answers).

A form that is not published is not listed.
`,
      },
      {
        id: "lead",
        when: "form-editor",
        md: `
The list ends with **Lead shifts: preferences and schedule**, the same schedule you find under [Lead shifts](/lead-shifts).
`,
      },
      {
        id: "messages",
        when: "form-results",
        md: `
- **Loading…**: wait.
- **No results for you to see yet.**: no published form names one of your roles, or it could not be loaded. Reload the page.
`,
      },
      {
        id: "back",
        when: "form-results",
        md: `
### How you get back here
Open the menu (☰) and tap **Results**.
`,
      },
    ],
  },
  {
    id: "entry.key",
    screens: ["/data-entry"],
    task: "Data entry",
    title: "Key paper survey forms",
    who: "signed-in",
    related: ["entry.form", "entry.review"],
    blocks: [
      {
        id: "no-access",
        when: "!perm:entry:key & !perm:entry:lead & !perm:entry:view & !perm:entry:export",
        md: `
Data entry is only for people with a data entry role. There is nothing for you to do on this screen. If you are on a data entry shift and think you should have access, ask your Shift Lead or a Lab Host.
`,
      },
      {
        id: "whose",
        when: "perm:entry:key",
        md: `
**You are typing in participants' paper survey forms.** They carry no names. Your own name is recorded as the person who typed each one.
`,
      },
      {
        id: "before",
        when: "perm:entry:key",
        md: `
### Before you start
- You need one of the lab's **data-entry laptops**. Keying does not work on any other device, even for Admins.
- Sign in on the laptop as yourself.
- This screen does not ask for a quiz or check your training. A data entry shift can require training before you sign up. The course is **Data Entry Wiz** under [Training](/training); it has no quiz.
- The laptop signs you out after 5 minutes without a touch. A form you have not saved is then lost.
- Do not guess. If you cannot read an answer, ask.
`,
      },
      {
        id: "envelope",
        when: "perm:entry:key",
        md: `
### Start an envelope
An envelope is one batch of paper from one sampling shift.

1. Open the menu (☰, top left) and tap **Data entry**. The tab **Key forms** is open.
2. **Site**: **BxB**, **Airport** or **Gate**.
3. **Shift date**: **check it.** In the evening it can already show tomorrow's date.
4. **Shift (e.g. Mon AM)**: up to 16 characters.
5. **Lane (Gate)**: up to 8 characters.
6. Tap **Start envelope**.

Every tap makes a new envelope. **You cannot reopen an earlier one**, so finish a batch in one go. If you must stop, note where you stopped and tell your lead: starting again counts from form 1.

The top line then shows site, date, shift, lane and **form N**, the number of the form you are about to type. Beside it, **N keyed** counts the forms saved in this envelope, with the average seconds per form.
`,
      },
      {
        id: "key",
        when: "perm:entry:key",
        md: `
### Type one form
The rows follow the paper from top to bottom: **Clicker #**, **Person #**, **of #**, then the numbered questions. The shaded row is where you are. Use the keyboard only.

- **One answer**: press the number shown beside it. After 9 come the small letters a, b, c, d (check Caps Lock is off). It moves on by itself.
- **Several answers**: press each number, then **Enter**. Press a number again to take it off. Do not use Backspace to take one off. If the list of numbers looks wrong, click the row and type it again.
- **A number**: type the digits. It moves on when the space is full; for a shorter number press **Enter**.
- **Unusual value. Enter keeps it, Backspace fixes it.**: the number is outside the usual range, such as an age under 16. Check the paper.
- **Left blank on the paper**: press the period key.
- **The rest of the form is blank**: press the minus key. Answers already typed stay, the others are marked blank, and you jump to the last line.
- **Write-in (Enter)**: appears after an answer whose name ends with an asterisk. Type the written words and press **Enter**. It may be empty.
- **Go back**: **Backspace** removes a typed digit, otherwise it moves up one row. You can also click any row.

A key that does not fit makes a buzz and a red flash, and nothing happens. If the keys do nothing at all, click on the form once.
`,
      },
      {
        id: "save",
        when: "perm:entry:key",
        md: `
### Save it
1. On the last line, **Press Enter** (or tap **Save & next**).
2. The form is saved at once. **form N** goes up by one and an empty form appears.

Nothing is kept until then. To fix a saved form, see [correct or remove a form](help:entry.form).

**End envelope** takes you back to the start. Saved forms stay. A form you have not saved is lost, without asking.
`,
      },
      {
        id: "rekey",
        when: "perm:entry:key",
        md: `
### Blind re-key
A second typing of an envelope someone else typed, to measure mistakes. You do not see their answers.

1. Tap **Blind re-key an envelope**. Census picks one. **Only tap it when you are ready**: once started, that envelope is not offered again.
2. The top line starts with **Blind re-key:**. Find that paper batch.
3. Type the forms **in the same order** as the first time. They are compared by form number.

The first typing is not changed. **No envelope is waiting for a re-key.** means there is none for you to do.
`,
      },
      {
        id: "problems",
        when: "perm:entry:key",
        md: `
### If it will not work
- **…: missing.** That row has no answer. Click it and type the answer, or the period key if the paper is blank.
- **…: not a number that fits.** / **not an option.** / **not a list of options.** Click that row and type it again.
- **…: too long.** A write-in can be up to 200 characters.
- **Site and date are required.** Also shown when the shift or lane is too long.
- **Not your envelope.** Someone else is now signed in. Start a new envelope.
- **Keying works only on a data-entry laptop.** or **Keying survey forms works only on the lab's data-entry laptops.** Move to one of those laptops.
- **Data entry isn't set up on this server yet.** or **No data key on this server.** Tell the Census tech team ([Contact](/contact)).
`,
      },
      {
        id: "read-only",
        when: "read-only & perm:entry:key",
        md: `
> Census is in read-only mode right now. No envelope can be started and no form saved.
`,
      },
      {
        id: "back",
        when: "perm:entry:key",
        md: `
### How you get back here
Open the menu (☰) and tap **Data entry**.
`,
      },
    ],
  },
  {
    id: "entry.form",
    screens: ["dialog:entry-form", "/data-entry"],
    task: "Data entry",
    title: "Correct or remove a keyed form",
    who: "perm:entry:key | perm:entry:lead | perm:entry:view",
    related: ["entry.key", "entry.review"],
    blocks: [
      {
        id: "whose",
        md: `
**A participant's survey answers, with no name.** The list shows who typed each form.
`,
      },
      {
        id: "open",
        md: `
### Open a form
Tap its line in the list. The window is headed with the site, date and form number.

There is no close button. Click outside the window or press **Esc**. **Changes you have not saved are dropped without asking.**

A window you may not change lists each question with its answer. **(blank)** means it was left blank. Written-in words are in quotes.
`,
      },
      {
        id: "fix",
        when: "perm:entry:key | perm:entry:lead",
        md: `
### Correct a form
On a data-entry laptop only. You can change a form you typed, or, if you lead data entry, one typed during the time of a shift you lead.

1. Open the form.
2. Click the row that is wrong and type the new answer. The keys work as in [typing a form](help:entry.key).
3. Tap **Save changes**. It is saved at once and the window closes.

The earlier version is kept behind the scenes with who changed it. This screen cannot show it, so to undo, type the old answer back.
`,
      },
      {
        id: "remove",
        when: "perm:entry:key | perm:entry:lead",
        md: `
### Remove a form
1. Open the form and tap **Remove form**.
2. Answer **Remove this form?** with **OK**.

The form leaves the lists and the downloads. **You cannot bring it back from the app.** To type that paper again, start a new envelope.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Only the keyer or their shift lead, on a data-entry laptop.** Ask the person named under **Keyed by**, or their lead.
- **Not found**: someone removed the form. Reload the page.
- **Not allowed**: you may not open this form.
- **…: missing.** or **…: not a list of options.** Click that row and type it again.
`,
      },
      {
        id: "read-only",
        when: "read-only & perm:entry:key | read-only & perm:entry:lead",
        md: `
> Census is in read-only mode right now. A form cannot be changed or removed. **Save changes** shows a message; **Remove form** leaves the form in place.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰), tap **Data entry**, then tap the form's line.
`,
      },
    ],
  },
  {
    id: "entry.review",
    screens: ["/data-entry"],
    task: "Data entry",
    title: "Check keyed forms and download the survey data",
    who: "perm:entry:key | perm:entry:lead | perm:entry:view | perm:entry:export",
    related: ["entry.key", "entry.form"],
    blocks: [
      {
        id: "mine",
        when: "perm:entry:key",
        md: `
**My forms**: the forms you typed. On a data-entry laptop only.
`,
      },
      {
        id: "lead",
        when: "perm:entry:lead",
        md: `
**My shifts' forms**: forms anyone typed during the time of a shift where you hold a lead position. On a data-entry laptop only. You can open and [correct them](help:entry.form).
`,
      },
      {
        id: "list",
        md: `
### The list
- **Envelope**: site, date, shift and lane. **re-key ·** in front marks a blind re-key.
- **Form**: its number in the envelope.
- **Keyed by**: the playa name of the person who typed it.
- **Keyed at**: date and time, Pacific.

The newest envelope is first. Only the newest survey year is shown. **No forms yet.** means the list is empty. Tap a line to [open the form](help:entry.form).
`,
      },
      {
        id: "all",
        md: `
### All forms
The tab **All forms** shows every saved form, on any device. The line above counts the forms and how many each person typed. **Blind re-key: X of Y fields differ (Z%)** appears once an envelope has been typed twice: it compares the two typings row by row.

If it says **0 forms** although forms have been typed, tell the Census tech team ([Contact](/contact)).
`,
      },
      {
        id: "download",
        md: `
### Download
1. Open [Data entry](/data-entry) on any device.
2. Tap **Download … (spreadsheet layout)** (one column per form, one row per question) or **Download … (one row per answer)** (also gives the typist's volunteer number and the time).
3. A file is saved on your device. Nothing in Census changes.

- Answers appear as the option numbers. A period means blank. Written-in words are on a row or column ending in _text.
- Removed forms are left out.
- **Blind re-keys are included**, so those paper forms appear twice. Leave the copies out before you count. In the one-row-per-answer file they have a number under rekey_of. The spreadsheet layout does not mark them.

Errors: **Not allowed**, **No data key on this server.**, **No such year**.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰) and tap **Data entry**.
`,
      },
    ],
  },
  {
    id: "content.calendar",
    screens: ["/content-calendar"],
    task: "Content tools",
    title: "The content calendar",
    who: "signed-in",
    related: ["content.calendar-item"],
    blocks: [
      {
        id: "no-access",
        when: "!content-editor & !form-editor",
        md: `
**Only content editors, form editors and Admins use the calendar.**
`,
      },
      {
        id: "what",
        when: "content-editor | form-editor",
        md: `
A plan of the text that has to be updated each year: what, who owns it, when it must be ready and when it goes public. Changing an entry does not change any text in the app. One thing does change what volunteers see: an entry can hide a checklist item until its release time.
`,
      },
      {
        id: "screen",
        when: "content-editor | form-editor",
        md: `
### On the screen
- **Year**: which year's plan you see. It starts at next year.
- **Add entry**: see [add or change an entry](help:content.calendar-item).
- **Copy … to …**: see below.
- **Update by**, **Release**, **What**, **Owner**, **Status**: one line per entry, earliest first; entries with no date are last. A dash means empty. **What** is a link when the entry names a page. **Hides checklist item “…” until release** shows under it when set.
- **Status**: **To do**, **Draft**, **In review** or **Published**. You set it by hand. **Published** here does not publish anything; it stops the reminder emails.
- **Edit**: opens the entry.
- **Nothing for … yet.** means the year is empty.
`,
      },
      {
        id: "reminders",
        when: "content-editor | form-editor",
        md: `
### Reminder emails
The owner is emailed 7 days before **Update by** and again on that day, unless the status is **Published**. No owner or no date means no email. Each of the two reminders is sent only once for an entry, even if you move the date.
`,
      },
      {
        id: "copy",
        when: "content-editor | form-editor",
        md: `
### Copy a year to the next
1. Set **Year** to the year to copy from.
2. Tap **Copy … to …**. It happens at once, without asking and without a message.
3. Change **Year** to the next one to see the result.

Entries are copied with their page, owner, checklist item and notes. Dates move forward 52 weeks, so they fall on the same weekday; check them. Status starts again at **To do**. An entry whose name the next year already has is not copied, so tapping twice adds nothing. To undo, delete the copies one by one.
`,
      },
      {
        id: "problems",
        when: "content-editor | form-editor",
        md: `
**That didn't save. Check the fields and try again.** appears above the list.
`,
      },
      {
        id: "read-only",
        when: "read-only & content-editor | read-only & form-editor",
        md: `
> Census is in read-only mode right now. Entries cannot be added, changed, copied or deleted.
`,
      },
      {
        id: "back",
        when: "content-editor | form-editor",
        md: `
### How you get back here
Open the menu (☰) and tap **Content calendar**.
`,
      },
    ],
  },
  {
    id: "content.calendar-item",
    screens: ["dialog:calendar-item", "/content-calendar"],
    task: "Content tools",
    title: "Add, change or delete a calendar entry",
    who: "content-editor | form-editor",
    related: ["content.calendar"],
    blocks: [
      {
        id: "fields",
        md: `
### The window
Headed **Add entry** or **Edit entry**.

- **What**: the name of the text. Required, up to 200 characters.
- **Page in the app (e.g. /forms)**: where the text lives. It must start with a slash and have no spaces.
- **Owner**: **Nobody yet**, or an Admin, content editor or form editor. The owner gets the reminders.
- **Update by**: the date it must be ready.
- **Release (YYYY-MM-DD HH:mm, Pacific)**: typed exactly like that, for example 2027-01-15 09:00.
- **Checklist item to hide until release**: see below.
- **Status**: **To do**, **Draft**, **In review** or **Published**.
- **Notes**: anything else.
`,
      },
      {
        id: "hide",
        md: `
### Hide a checklist item until release
Type the item's short code. While the **Release** time is in the future, the item is left off **everyone's** checklist. It needs a release time. A code typed wrong hides nothing.

- **welcome**: Learn more about Black Rock City Census…
- **plans**: Tell us your plans for this year's event
- **behavioral-standards**: Review and sign the Behavioral Standards Agreement
- **burner-profile**: Review and update your Burner Profile
- **passcode**: Record your passcode for on-playa access
- **training**: Complete required training courses
- **sap-requirements** (Setup Access Pass): Sign up for pre-event shifts to earn a Census SAP for early entry
- **camp-steward-shift**: Sign up for one or two Camp Steward shifts
- **staff**: Staff, early entry confirmed
- **view-my-shifts**: View my current shifts
- **view-add-census-shifts**: View/Add Census shifts
- **discord**: Connect your Discord account (optional)
- A yearly form: **form-** followed by the number in the form's web address.
`,
      },
      {
        id: "save",
        md: `
### Save or delete
1. Tap **Save** (greyed out until **What** is filled in). The window closes and the list updates.
2. **Cancel**, clicking outside, or **Esc** closes without saving.

**Delete** removes the entry **at once, without asking**, and you cannot bring it back from the app. A checklist item it was hiding shows again.
`,
      },
      {
        id: "problems",
        md: `
**That didn't save. Check the fields and try again.** The message is on the page **behind** the window, above the list. Check the slash in the page, the form of the release time and the spelling of the checklist code.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the menu (☰), tap **Content calendar**, then **Add entry** or the entry's **Edit**.
`,
      },
    ],
  },
  {
    id: "content.emails",
    screens: ["/emails"],
    task: "Content tools",
    title: "The app's emails",
    who: "signed-in",
    related: ["content.edit", "content.history", "content.shared-text"],
    blocks: [
      {
        id: "what",
        md: `
The subject and text of the emails the app sends. Looking changes nothing and sends nothing.
`,
      },
      {
        id: "list",
        md: `
### On the screen
One card per email, each with its **Subject**, its **Body** and the list of fill-in words it can use:

- **Signed up for a shift** and **Added to a shift by someone else**
- **Lead/driver shifts assigned (round published)**
- **Dropped a shift** and **Removed from a shift by someone else**
- **Shift canceled**, **Canceled shift is back on** and **Shift rescheduled**
- **Invited to fill in a form** (only forms limited to certain roles)
- **Content calendar reminder (to the owner, #850)**
- **Form decision (only choices marked to email)**
- **Critical opening (to the volunteer coordinators)**
- **Shift lead wrap-up reminder**
- **Setup Access Pass (SAP)**
- **Link sent from a playa tablet**
- **Shifts are open (mailing list and Discord)**
- Four welcome emails marked **(prod ETL)**, which are sent by a separate job.
`,
      },
      {
        id: "edit",
        when: "content-editor",
        md: `
### Change an email
**Your change applies to every person who gets that email from then on.**

1. Under the **Subject** or **Body**, tap **Edit**.
2. Change the words and tap **Save draft**.
3. Tap **Review & publish**, read the changes, tap **Publish**.

Subject and body are saved and published separately. Publish both if you changed both. Emails already waiting to go keep the old wording. There is no button to send a test. See [how editing text works](help:content.edit).
`,
      },
      {
        id: "fields",
        when: "content-editor",
        md: `
### Before you publish
- Words in double curly brackets, such as {{name}}, are filled in when the email is sent. Keep them exactly as typed, and use only the ones listed under that email. A misspelled one comes out empty.
- In **Lead/driver shifts assigned**, {{count}} is the number of shifts.
- **Emails go out as plain text.** Bold, colors, pictures and links behind words are dropped. Write out any web address you want people to get.
- Never publish an empty body: the email would go out empty.
`,
      },
      {
        id: "undo",
        when: "content-editor",
        md: `
To get the old wording back, use **History**: see [earlier versions](help:content.history). An email already sent cannot be changed.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Admins: menu (☰), **Emails**. Everyone else: [Open Emails](/emails).
`,
      },
    ],
  },
  {
    id: "content.shared-text",
    screens: ["/shared-text"],
    task: "Content tools",
    title: "Shared links, addresses and checklists",
    who: "signed-in",
    related: ["content.edit", "content.history", "content.emails"],
    blocks: [
      {
        id: "what",
        md: `
Text used in more than one place: survey links, where the contact form sends messages, and the checklists printed on shift lead sheets.
`,
      },
      {
        id: "links",
        md: `
### Shared links and addresses
- **Survey link (general)**: used when one of the next three is published empty.
- **Survey link in the reminder calendar files**: the link inside the [survey reminder](/census-survey-reminders) calendar files.
- **Survey link on new QR codes**: QR codes made from then on.
- **Survey address printed on volunteer labels**: labels printed from then on.
- **Contact form: App Help/Feedback**, **Census Manager**, **Data Nerds**, **Volunteer Coordinator**: who is emailed when someone picks that choice on [Contact](/contact). Separate several addresses with commas. Published empty, the message is still saved but no one is emailed.
`,
      },
      {
        id: "sheets",
        md: `
### Shift sheet checklists
**Gate Sampling**, **Airport Sampling**, **Data Entry**, **Lab Host** and **Pop Up Lab Host**. Each bullet becomes one tick box on the sheet you print from [Printing](/printing).
`,
      },
      {
        id: "edit",
        when: "content-editor",
        md: `
### Change one
**Your change applies to everyone.**

1. Under the item, tap **Edit**, change it, tap **Save draft**.
2. Tap **Review & publish**, then **Publish**.

For a checklist, keep one bullet per tick box. Printed sheets, labels and calendar files already saved by someone do not change. See [how editing text works](help:content.edit) and [earlier versions](help:content.history).
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Admins: menu (☰), **Shared text**. Everyone else: [Open Shared text](/shared-text).
`,
      },
    ],
  },
  {
    id: "content.edit",
    screens: [
      "dialog:content-editor",
      "dialog:content-review",
      "/emails",
      "/shared-text",
    ],
    task: "Content tools",
    title: "Change text in the app",
    who: "content-editor | perm:training:edit",
    related: ["content.history"],
    blocks: [
      {
        id: "scope",
        when: "content-editor",
        md: `
**You are changing text that other people read.** Wherever you see **Edit** under a block of text, you can change it: the public home page, training courses, emails, shared text, help windows and more.
`,
      },
      {
        id: "scope-training",
        when: "perm:training:edit & !content-editor",
        md: `
**You are changing text that other people read.** You can edit the text of training course pages.
`,
      },
      {
        id: "versions",
        md: `
### Draft and published
- **Draft**: saved but not live. Editors see a note under the block; everyone else still sees the old text.
- **Published**: live for everyone who sees that block. It replaces the text built into the app, and **later app updates to the built-in wording will not show there**.

Each block has at most one draft.
`,
      },
      {
        id: "playa-copy",
        md: `
### Changes and the playa
Phones and tablets on the Census Wi-Fi read a copy of the app at CensusLab. Until the event, that copy picks up changes made online about every 15 minutes while it has internet. Once CensusLab takes over, the online site is read-only and help and other text are edited at CensusLab.
`,
      },
      {
        id: "steps",
        md: `
### Edit and publish
1. Tap **Edit** (or **Edit draft**) under the block. The text becomes an editor.
2. Make your changes.
3. Tap **Save draft**. If you see **Fix or ignore each of these, then Save draft:**, tap **Fix** or **Ignore** on each grammar or style point, then tap **Save draft** again.
4. A blue line says **Draft saved … by …, not live yet.** Tap **Review & publish**.
5. In **Review changes**, added and removed words are marked. Tap **Publish**. It goes live at once, with no second question. You see **Published**.

You can publish your own draft. In the same window, **Close** keeps the draft for later. **Discard draft** drops it at once, without asking; you can still find it under [History](help:content.history).

**Cancel** in the editor, or leaving the page, throws away what you typed, without asking.
`,
      },
      {
        id: "tools",
        md: `
### The toolbar
Headings, text size, bold, italic, underline, text color, highlight, alignment, bulleted and numbered lists, indent, link, table, remove formatting, undo and redo.

- **Link to a page in the app**: pick a screen from the lists **Pages**, **Pop-ups (open over the current page)**, **Admin pages** or **Admin setup pages**.
- **Pictures**: PNG, JPEG, GIF or WebP under 5 MB. You can also paste or drag one in. **A picture is uploaded the moment you add it**, even if you then cancel. Treat it as public and never add a private picture.
`,
      },
      {
        id: "together",
        md: `
### Two people at once
- **… is editing (since …). If you both save, the second save will be asked to merge.** Talk to them first.
- **… saved this section at … (Pacific) after you opened it. Your edits are still here.** **Load theirs** puts their text in your editor and **your typing is lost**. **Save mine anyway** makes yours the draft; theirs stays in History.
`,
      },
      {
        id: "problems",
        md: `
### If it will not work
- **Save failed. Check your connection and try again.** Your typing is still there.
- **Someone changed this section in the meantime. Have a look and try again.** Shown on publish or discard.
- **Images must be PNG, JPEG, GIF or WebP.**, **Images must be under 5 MB.**, **Image upload failed.**
`,
      },
      {
        id: "read-only",
        when: "read-only",
        md: `
> Census is in read-only mode right now. Drafts cannot be saved or published.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the screen that shows the text and tap **Edit** under it.
`,
      },
    ],
  },
  {
    id: "content.history",
    screens: ["dialog:content-history"],
    task: "Content tools",
    title: "Earlier versions of a text",
    who: "content-editor | perm:training:edit",
    related: ["content.edit"],
    blocks: [
      {
        id: "what",
        md: `
**History** under a block opens **Version history**: every saved version of that block, newest first, with date and time (Pacific), who saved it and who published it. **(live)** is what people see now, **(draft)** is the waiting draft, **(unpublished draft)** was saved and never published. **Built-in text**, last, is the wording that came with the app.
`,
      },
      {
        id: "look",
        md: `
### Look at a version
Tap it to see it on the right. **Show changes since** marks what changed: **The version before it**, **Don't compare**, or another version you pick. **Close** leaves everything as it is.
`,
      },
      {
        id: "restore",
        md: `
### Bring a version back
1. Tap the version, then **Restore as draft**. It is greyed out on the waiting draft itself.
2. **Review changes** opens. Nothing is live yet.
3. Tap **Publish**.

A draft that was already waiting is replaced, and stays in the list.

To return to the built-in wording, restore **Built-in text** and publish it. That publishes today's built-in words as your own version, so later app updates to them still will not show.
`,
      },
      {
        id: "problems",
        md: `
- **Someone saved this section in the meantime. Close and reopen History.**
- **Restore failed**: try again.
`,
      },
      {
        id: "back",
        md: `
### How you get back here
Open the screen that shows the text and tap **History** under it.
`,
      },
    ],
  },
];
