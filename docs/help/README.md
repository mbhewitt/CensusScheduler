# In-app help

Every screen has a **?** (top right) and so do the windows that open over it.
`/help` is the same text in one place, and prints as the training manual.

## Where things are

| What | Where (under `client/src`) |
|------|----------------------------|
| The words, one file per area | `help/topics/<area>.ts` |
| Who sees what | `help/audience.ts`, `help/server.ts` |
| The API (filters by reader) | `pages/api/help.ts` |
| The **?** and the links in help | `components/help/` |
| The `/help` page | `app/help/Help.tsx` |
| The markdown round trip | `help/copy.ts`, `scripts/help-copy.ts` |
| Checks | `tests/unit/help.test.ts`, `e2e/tests/56-help.spec.ts` |

## Every change keeps it true (#827)

Change the topics in `client/src/help/topics/` in the same pull request as the
screen, and say so under Help in the description: `Help updated: <topic ids>`
or `Help not needed: <why>`. `client/tests/unit/help.test.ts` fails when a new
page or window has no help topic, or a help link points nowhere.

## A topic

```ts
{
  id: "shifts.remove",                 // <area>.<name>, never renamed
  title: "Take someone off a shift",
  task: "Shifts",                      // the heading it sits under on /help
  screens: ["dialog:remove-volunteer", "/shifts/[timeId]/volunteers"],
  who: "signed-in",                    // optional: who may read it at all
  blocks: [{ id: "steps", when: "shift:remove-others", md: "..." }],
  related: ["shifts.add"],
}
```

- A window gets help by passing `help="<key>"` to `DialogContainer` and naming
  `dialog:<key>` in a topic. If it writes to one person's record, pass
  `subject` too, so help says whose.
- Each block is stored and edited on its own, as `help.<topic id>.<block id>`.
  A version for another context is another block (`who`, `who--others`), so it
  can be edited alone. Ids never change once released: a published edit hangs
  on them.
- `when` / `who`: tags from `HELP_TAGS` or `perm:<permission>`, joined with
  `&`, `|`, `!` (no brackets). Text a reader may not see is never sent to them.
- Text: `### heading`, `- ` and `1. ` lists, `> ` warnings, `**bold**`,
  `[words](/path)` opens a screen, `[words](help:topic.id)` explains without
  leaving, `#profile` / `#settings` open those pop-ups.

## Published edits

Text published in the app wins over the built-in text and a deploy never
overwrites it. So when you change the built-in text of a block, check whether
the app holds a published edit of it (the content editors can tell you).

## Editing all of it as one file

```
cd client
npx tsx scripts/help-copy.ts export /tmp/help.md          # for reading and marking up
npx tsx scripts/help-copy.ts import /tmp/help.md          # changes go back to their files
npx tsx scripts/help-copy.ts import new.md setup          # a new area's topics
```

The import refuses unknown readers, repeated ids, links to missing topics and
screens that are not in the checklist (`inventory.json`).

## Writing

Start with what the reader came to do. Say whose record changes, what each
control does, whether it saves at once, how to tell it worked, and how to undo
it. Quote labels exactly. Plain words. Never present Census credit as a reward.
