# Help checklist

One row per page, window, menu, panel and meaningful state.
Built from the code; generated, so edit the generator, not this file.

Help written: 117 of 117 rows (page: 57/57, window: 36/36, menu/panel: 9/9, state: 15/15).
Opened in a browser test: 0.

Columns: who can reach it; mode (online / on playa / pink tablet);
whose record it shows or changes; help on main before this work;
topic ids now; links in and out; how it was checked.

| Screen | How it opens | Who | Mode / device | Whose record | Before | Topic now | Links in → out | Checked |
|---|---|---|---|---|---|---|---|---|
| `/` | menu > Home; app icon (signed out: public home) | anyone, signed in or not | all | none | none | home.public | menu → /sign-in, Hive, Discord, profiles (internet) | code-read |
| `/` | menu > Home (signed in: your checklist) | any signed-in person | all | own | none | home.checklist, home.shifts | menu, after sign-in → /shifts, /training, BS page, forms | code-read |
| `/home` | menu > Public Home page | Admin | all | none | none | home.public | menu → as public home | code-read |
| `/sign-in` | Sign in (top right); any page that needs an account | anyone, signed in or not | pink tablet: passcode; elsewhere: Burning Man sign-in (online) | none | none | account.sign-in | bar, menu, redirects → /volunteers/account/create | code-read |
| `/auth/complete` | end of Burning Man sign-in | anyone, signed in or not | online | own | none | account.auth-complete | - → Home or where you were going | code-read |
| `/volunteers/account/create` | Create account on the sign-in screen | anyone, signed in or not | pink tablet (button) | none | none | account.create | /sign-in → /sign-in, Home | code-read |
| `/roles/behavioral-standards/[shiftboardId]` | forced on playa until signed; checklist item | any signed-in person | all | own | none | account.behavioral-standards | checklist, redirect → Home, sign out (decline) | code-read |
| `/volunteers/[shiftboardId]/info` | Home (own); View account / Volunteers row (another person) | own page: any signed-in; others: Admin | all | own or another person's | shallow | home.another-volunteer, home.checklist, home.shifts | shift page View account, Volunteers, roles, SAPs → /shifts, training, BS page, /volunteers | code-read |
| `/volunteers/[shiftboardId]/account` | old address; goes to info (own id also opens My profile) | as info | all | own or another person's | none | account.profile | form answers → info | code-read |
| `/volunteers/[shiftboardId]/schedule` | My shifts in the account menu; goes to /shifts | any signed-in person | all | own | none | shifts.browse | account menu → /shifts | code-read |
| `/passcode-reset` | menu > Reset passcode | Admin, ResetPassword permission | all | another person's | none | account.passcode-reset | menu → passcode window | code-read |
| `/unsubscribe` | link in Census emails | any signed-in person | online | own | none | account.unsubscribe | email footer → - | code-read |
| `/shifts` | menu > Shifts; My shifts; checklist | signed in; on playa also signed out | all | own marks plus everyone's counts | none | shifts.browse, general.shift-filters | menu, Home, training confirmation → shift page | code-read |
| `/shifts/[timeId]/volunteers` | tap a shift card | signed in; on playa also signed out | all | everyone on the shift | none | shifts.detail, shifts.add, shifts.remove, shifts.review, shifts.check-in, general.row-menu | Shifts, checklist View volunteers → add / remove / review windows, View account | code-read |
| `/training` | menu > Training | anyone, signed in or not | all | none | none | training.list | menu, checklist → courses, Hive (internet), game | code-read |
| `/training/[slug]` | a course card or checklist course name | anyone, signed in or not | all | none | none | training.course | /training, checklist → pages, confirmation, Hive | code-read |
| `/training/[slug]/[pageId]` | a page in the course list; Start or Resume | anyone, signed in or not | all | none | none | training.course | course page, Back/Next → course page, confirmation | code-read |
| `/training/confirmation/[code]` | Record my completion; link from a Hive course | any signed-in person | all | own | none | training.confirmation | course, Hive → info, /shifts | code-read |
| `/training/sampling-game` | Training > Random Sampling practice game | any signed-in person | all | own | none | training.game, training.game-controls | /training → - | code-read |
| `/help` | menu > Help; All help topics in any help window | anyone, signed in or not | all | none | shallow | general.getting-around, general.wifi, general.shared-tablet, general.tablet-care, general.fallback, general.menu, general.account-menu, general.footer, general.back, general.read-only, general.help-not-loaded, general.tables, general.email-link, admin.menu, tablet.wifi, tablet.training, tablet.account, tablet.schedule, tablet.leaving, tablet.custody, tablet.roster, tablet.reviews, tablet.helping, tablet.fallback | menu, every ? → every screen | code-read |
| `/contact` | menu > Contact | anyone, signed in or not | all | none | none | public.contact | menu, Help → - | code-read |
| `/reports` | menu > Reports | anyone, signed in or not | all | none | none | public.reports | menu → report files | code-read |
| `/census-survey-reminders` | public sign-up link for survey reminders | anyone, signed in or not | online | none | none | public.survey-reminders | - | code-read |
| `/doodle` | tap the Census logo at the foot of a page (no menu entry) | any signed-in person | all | none | none | public.doodle | - | code-read |
| `/photos` | menu > Photos | any signed-in person | online only | own uploads | none | public.photos, public.photo | menu → - | code-read |
| `/lead-shifts` | menu > Lead shifts | any signed-in person; empty for anyone not asked | online only | own preferences; schedule for editors | none | lead-shifts.answers, lead-shifts.schedule | menu, Results → - | code-read |
| `/forms` | menu > Forms | FormEditor, a form's results roles (others see an error page) | all | none | none | forms.list | menu → form pages | code-read |
| `/forms/[formId]` | checklist item or Forms list | any signed-in person | all | own answers | none | forms.fill | checklist, /forms → - | code-read |
| `/forms/[formId]/answers` | Forms > answers | results roles for that form, FormEditor | all | other people's answers | none | forms.answers | /forms, /results → volunteer account | code-read |
| `/forms/[formId]/edit` | Forms > edit | FormEditor | all | none | none | forms.edit | /forms → - | code-read |
| `/results` | menu > Results | Admin, FormEditor, a form's results roles | all | other people's answers | none | forms.answers, results.view, lead-shifts.schedule | menu → /forms answers, /lead-shifts | code-read |
| `/volunteers` | menu > Volunteers | Admin | all | other people | none | people.volunteers | menu, account breadcrumb → info page | code-read |
| `/roles` | menu > Roles | Admin | all | none | none | roles.what-they-change, roles.list | menu → role volunteers | code-read |
| `/roles/[roleId]/volunteers` | ••• on a role > View volunteers | Admin | all | other people | none | roles.volunteers | /roles → info page | code-read |
| `/permissions` | menu > Permissions (Admin); no menu entry for other permission editors | Admin, permissions:manage | all | none | none | roles.what-they-change, permissions.page | menu → - | code-read |
| `/shifts/categories` | menu > Admin setup > Shifts > Categories | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | categories.list | menu → drafts, windows | code-read |
| `/shifts/types` | menu > Admin setup > Shifts > Types | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | types.list | menu → drafts, windows | code-read |
| `/shifts/types/create` | Create on the types list | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | types.edit | menu → drafts, windows | code-read |
| `/shifts/types/update/[typeId]` | ••• on a type > Update shift type | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | types.edit | menu → drafts, windows | code-read |
| `/shifts/positions` | menu > Admin setup > Shifts > Positions | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | positions.list | menu → drafts, windows | code-read |
| `/shifts/positions/create` | Create on the positions list | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | positions.edit | menu → drafts, windows | code-read |
| `/shifts/positions/update/[positionId]` | ••• on a position > Update shift position | Admin, ShiftEditor permission (shift_setup:update) | all | none | none | positions.edit | menu → drafts, windows | code-read |
| `/drafts` | menu > Drafts | Admin, ShiftEditor permission, FormEditor; ShiftEditor permission publishes shift drafts only | all | none | none | drafts.review | menu, setup pages → - | code-read |
| `/dates` | menu > Admin setup > Dates | Admin (SuperAdmin role) | all | none | none | dates.list | menu → - | code-read |
| `/publishing` | menu > Admin setup > Publishing | Admin (SuperAdmin role) | all | none | none | publishing.windows | menu → - | code-read |
| `/settings` | menu > Settings (Admin) | Admin | all | none | none | admin.settings | menu → - | code-read |
| `/content-calendar` | menu > Content calendar | content editors, form editors, Admin | all | none | none | content.calendar, content.calendar-item | menu → - | code-read |
| `/emails` | menu > Emails (Admin) | any signed-in person; editing: content editors | all | none | none | content.emails, content.edit | menu → - | code-read |
| `/shared-text` | menu > Shared text (Admin) | any signed-in person; editing: content editors | all | none | none | content.shared-text, content.edit | menu → - | code-read |
| `/data-entry` | menu > Data entry; data-entry laptop | data entry permissions (entry:*), Admin | computer, data-entry laptop | survey forms (no names) | none | entry.key, entry.form, entry.review | menu → - | code-read |
| `/logs` | menu > Admin setup > Logs | Admin (SuperAdmin role) | all | other people | none | admin.logs, admin.change-history | menu → - | code-read |
| `/saps` | menu > Admin setup > SAPs | Admin (SuperAdmin role) | online | other people | none | admin.saps | menu → info page | code-read |
| `/printing` | menu > Admin setup > Printing | Admin (SuperAdmin role) | all | none | none | admin.printing | menu → - | code-read |
| `/qr-codes` | menu > Admin setup > QR Codes | Admin (SuperAdmin role) | all | none | none | admin.qr-codes | menu → - | code-read |
| `/provision-tablet` | menu > Admin setup > Provision Tablet | Admin (SuperAdmin role) | all | none | none | admin.tablets | menu → /provision (on the tablet) | code-read |
| `/provision` | scanned QR code on the new tablet | anyone, signed in or not | the tablet being set up | none | none | admin.tablet-scan | /provision-tablet QR → - | code-read |
| `dialog:profile` | account menu > My profile; #profile | any signed-in person | all | own, always | shallow | account.profile | - | code-read |
| `dialog:settings` | account menu > App settings; #settings (email footer) | any signed-in person | all | own | shallow | account.settings | - | code-read |
| `/help-editing` | menu > Help text (content editors) | content editors | all | none | none | content.help-text | menu → - | code-read |
| `dialog:help-section` | a section on the Help text page | content editors | all | none | none | content.help-text | - | code-read |
| `dialog:add-volunteer` | Add this shift / Add volunteer on a shift | signed in; on playa the button also shows signed out | all | person in the Volunteer box | none | shifts.add | - | code-read |
| `dialog:remove-volunteer` | ••• > Remove shift / Remove volunteer; Remove on a shift card | self; leads and coordinators: others | all | person named in the window | none | shifts.remove | - | code-read |
| `dialog:edit-review` | speech bubble on a roster or a person's shifts | reviews:write (never yourself) | all | another person's | none | shifts.review | - | code-read |
| `dialog:update-passcode` | Update passcode / Set passcode; Reset | self; Admin; ResetPassword | all | person named in the window | none | account.passcode | - | code-read |
| window: Edit this shift `dialog:shift-edit` | Edit this shift on a shift page | SuperAdmin | all | none | none | shifts.edit | - | code-read |
| window: Create date `dialog:date-create` | from its setup list | as its page | all | none | none | dates.edit | - | code-read |
| window: Update date `dialog:date-update` | from its setup list | as its page | all | none | none | dates.edit | - | code-read |
| window: Delete date `dialog:date-delete` | from its setup list | as its page | all | none | none | dates.delete | - | code-read |
| window: Create role `dialog:create-role` | from its setup list | as its page | all | none | none | roles.create | - | code-read |
| window: Update role `dialog:update-role` | from its setup list | as its page | all | none | none | roles.update | - | code-read |
| window: Delete role `dialog:delete-role` | from its setup list | as its page | all | none | none | roles.delete | - | code-read |
| window: Add role volunteer `dialog:add-role-volunteer` | from its setup list | as its page | all | none | none | roles.add-volunteer | - | code-read |
| window: Remove role volunteer `dialog:remove-role-volunteer` | from its setup list | as its page | all | none | none | roles.remove-volunteer | - | code-read |
| window: Create shift category `dialog:category-create` | from its setup list | as its page | all | none | none | categories.edit | - | code-read |
| window: Update shift category `dialog:category-update` | from its setup list | as its page | all | none | none | categories.edit | - | code-read |
| window: Delete shift category `dialog:category-delete` | from its setup list | as its page | all | none | none | categories.delete | - | code-read |
| window: Delete shift position `dialog:position-delete` | from its setup list | as its page | all | none | none | positions.delete | - | code-read |
| window: Delete shift type `dialog:type-delete` | from its setup list | as its page | all | none | none | types.delete | - | code-read |
| window: Add position `dialog:position-add` | from its setup list | as its page | all | none | none | types.add-position | - | code-read |
| window: Remove position `dialog:position-remove` | from its setup list | as its page | all | none | none | types.remove-position | - | code-read |
| window: Add time `dialog:time-add` | from its setup list | as its page | all | none | none | types.add-time | - | code-read |
| window: Update time `dialog:time-update` | from its setup list | as its page | all | none | none | types.update-time | - | code-read |
| window: Remove time `dialog:time-remove` | from its setup list | as its page | all | none | none | types.remove-time | - | code-read |
| window: content calendar item `dialog:calendar-item` | a row in Content calendar | content editors | all | none | none | content.calendar-item | - | code-read |
| window: data entry form `dialog:entry-form` | a form in Data entry | data entry permissions | all | none | none | entry.form | - | code-read |
| window: photo `dialog:photo` | a photo | any signed-in person | online only | none | none | public.photo | - | code-read |
| window: QR code editor `dialog:qr-editor` | QR Codes | Admin (SuperAdmin role) | all | none | none | admin.qr-editor | - | code-read |
| window: report viewer `dialog:report` | a report in Reports | anyone, signed in or not | all | none | none | public.report-viewer | - | code-read |
| window: content editor / history `dialog:content-editor` | Edit or History under editable text | content editors (training: training:edit) | all | none | none | content.edit | - | code-read |
| window: email me this link `dialog:offline-link` | a website link at the Lab (offline) | anyone, signed in or not | on playa | the address typed | none | general.email-link | - | code-read |
| window: practice game instructions `dialog:game-how-to-play` | inside the sampling game | any signed-in person | all | none | none | training.game-controls | - | code-read |
| window: practice game shift lead `dialog:game-shift-lead` | inside the sampling game | any signed-in person | all | none | none | training.game-controls | - | code-read |
| window: practice game paused `dialog:game-paused` | inside the sampling game | any signed-in person | all | none | none | training.game-controls | - | code-read |
| `menu: ☰ general` | ☰ top left: Home, Shifts, Training, Lead shifts, Photos, Reports, Help, Contact, Sign in / Sign out | anyone, signed in or not | all | none | none | general.menu | - | code-read |
| `menu: ☰ Admin / Tools / Admin setup` | ☰ top left, by role and permission | Admin or permission | all | none | none | admin.menu | - | code-read |
| `menu: account (initials)` | My profile, My shifts, App settings, Sign out | any signed-in person | all | none | none | general.account-menu | - | code-read |
| `menu: ••• on a roster row` | View account (admin), Remove volunteer / Remove shift | any signed-in person | all | none | none | general.row-menu | - | code-read |
| `panel: Shifts filters` | funnel button: Timeline, Type, Date, Availability, My Shifts, Reset all filters | anyone, signed in or not | all | none | none | general.shift-filters | - | code-read |
| `panel: table toolbar` | search, columns, filters, pages on list screens | as its page | all | none | none | general.tables | - | code-read |
| `panel: Back to where you were` | after a help link left a screen | anyone, signed in or not | all | none | none | general.back | - | code-read |
| `panel: read-only banner` | site-wide while read-only | anyone, signed in or not | all | none | none | general.read-only | - | code-read |
| `panel: footer` | bottom of every page | anyone, signed in or not | all | none | none | general.footer | - | code-read |
| `state: signed out on a shift` | on playa, add button without a session | anyone, signed in or not | all | none | none | shifts.add | - | code-read |
| `state: shift full` | card says Full; position cannot be picked | anyone, signed in or not | all | none | none | shifts.browse | - | code-read |
| `state: not eligible (role missing)` | lock and reason on the card | any signed-in person | all | none | none | shifts.browse | - | code-read |
| `state: overlaps another shift` | warning on the card and in the window | any signed-in person | all | none | none | shifts.add | - | code-read |
| `state: Behavioral Standards unsigned` | forced page; add refused | any signed-in person | all | none | none | account.behavioral-standards | - | code-read |
| `state: not yet trained` | checklist item; course list | any signed-in person | all | none | none | training.list | - | code-read |
| `state: sign-up window not open / closed` | message when adding | any signed-in person | all | none | none | shifts.add | - | code-read |
| `state: canceled shift` | CANCELED marks | anyone, signed in or not | all | none | none | shifts.detail | - | code-read |
| `state: past shift` | no self remove | any signed-in person | all | none | none | shifts.remove | - | code-read |
| `state: read-only` | writes refused | anyone, signed in or not | all | none | none | shifts.add | - | code-read |
| `state: offline / no internet` | website links offered by email; Hive unavailable | anyone, signed in or not | all | none | none | training.list | - | code-read |
| `state: empty lists` | no shifts match, no one found, all items complete | anyone, signed in or not | all | none | none | shifts.browse | - | code-read |
| `state: session ended (shared tablet)` | signed out after 5 idle minutes | anyone, signed in or not | all | none | none | account.sign-in | - | code-read |
| `state: off-season` | banner: shifts released in June | anyone, signed in or not | all | none | none | home.public | - | code-read |
| `state: help did not load` | Retry in the help window | anyone, signed in or not | all | none | none | general.help-not-loaded | - | code-read |

## What the add-a-shift help promises, and how each was checked

| Promise | Checked |
|---|---|
| The email says who added you | code read |
| Added from 1 hour before the start: also marked checked in; earlier: not | code read |
| A shift before the gates open sets the arrival date to the day before | code read |
| A shared tablet signs out after 5 idle minutes and nothing half-filled is added | code read |
| Close help returns to the window with the choices still there | code read |
| An arrival date already chosen earlier is kept | code read |
| On playa the email can arrive later | code read |

The words themselves were written from the code. The browser tests open the help; they do not
prove every sentence in it.

## Open changes that will need the help updated

Help quotes what is on main. When one of these merges, update the topic named.

| Pull request | What changes | Topic |
|---|---|---|
| #1036, #1031 | Sign-up buttons are relabelled and offered from the shift card; My shifts opens filtered | shifts.browse, shifts.detail, shifts.add |
| #988 | Who can add another volunteer to a shift | shifts.add, shifts.detail |
| #981, #979, #976, #1009, #987, #1047 | Shift names, event day names, open-spot counts, position descriptions | shifts.browse, shifts.detail |
| #1006 | Confirmations before role changes, deleting, declining the Behavioral Standards; a signed agreement shows no Decline button. The standards topic is written for both, check it after the merge | home.another-volunteer, account.behavioral-standards |
| #1030 | Withdraw signature button on a signed agreement | account.behavioral-standards |
| #1028, #1045 | Ask before closing a window with typed text; review drafts | shifts.review, general.getting-around |
| #1044, #993 | Notice before idle sign-out; web sessions expire | account.sign-in, general.shared-tablet |
| #1022 | Reviews and notes show who wrote them | shifts.review, home.another-volunteer |
| #1048 | Notes about a shift, new Shift notes page | new topic (shifts) |
| #989, #1029 | Per-requirement exemptions, early entry wording | home.checklist |
| #1050 | Sign-in page wording | account.sign-in |
| #1011, #996, #1002 | The blue shift-release notice on Home becomes a season message; public Home wording | home.checklist, home.public |
| #1064 | Acronyms spelled out on screens; it also edits the old help file this change removes | topics that quote a changed label |
| #815 (in progress) | Camping and early entry become a summary with Add my plans / Change my plans, opening My plans for this year in My profile | home.checklist, account.profile |
| #1087, #1097 | Every field of the shift type and position forms gets a line under it; #1097 splits the type form into tabs | types.*, positions.* |
| #1107 | New Shift descriptions screen, opened from Shift types; needs its own topic | types.list |
| #1169 | The unsubscribe link in emails opens a one-button page that works without signing in | account.settings, account.unsubscribe |
| #1149 | New Find a person screen; needs its own topic | none yet |
| #1085 | Setup Access Pass delivery | admin.saps |
| #1081 | The checklist shows how many items are done | home.checklist |
| #1103, #1105, #1111, #1117 | New Admin screens (Staffing, Merge accounts, Resources) and resources on the shift page | new topics (setup, people, shifts) |
| not yet open | Survey reminder dates come from the Dates page, future ones only | public.survey-reminders |
| #1033 | Check-in without a connection | shifts.check-in |
| #1040, #1005, #1032, #1043 | Training: test out and later training changes | training.course |
| #1049, #1034, #1016, #1015, #1012, #986 | New practice games (new pages) | new topics (training) |


## Settings that change what people see (names only)

- `NEXT_PUBLIC_PIN_ENABLED`: on-playa behaviour for the whole deployment (walk-up shifts, check-in, forced Behavioral Standards).
- A provisioned tablet cookie does the same for one device; a data-entry laptop is its own kind.
- `NEXT_PUBLIC_OKTA_ENABLED`: Burning Man sign-in offered.
- `CENSUS_READ_ONLY`, `CENSUS_READ_ONLY_MESSAGE`: writes refused, banner shown.
- `APP_BASE_URL`, `PLANNING_APP_URL`: where links point. `PHOTOS_DIR`, `PHOTOS_DRIVE_ID`, `SAP_FILES_DIR`: whether photos and pass files exist.

## Deployed site compared with the code (signed out, read only, 2026-12-21)

- Public pages answered: home, help, sign-in, training, reports, contact, survey reminders. `/shifts` sends a signed-out visitor to sign-in, so the site runs in online mode.
- One published text block exists (photo consent); no published help or training edits are visible to the public.
- A visitor there is not a provisioned or data-entry device.
- Not determined: which version is deployed, anything behind sign-in, drafts, read-only state at other times, what on-playa and tablet settings are on the Census Lab server.

