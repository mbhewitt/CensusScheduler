# Contributing

For people and for coding agents.

## Help is part of every change (#827)

Before asking for review, check what your change does to the in-app help:

- **The screen or window you changed**, and its topic in `client/src/help/topics/`.
- **Related screens**: anything that shows the same information or leads here.
- **Links in both directions**: help links that point at what you changed, and
  links on the screen that lead somewhere you renamed or moved.
- **Effects further on**: emails, reports, checklist items, what other people see.

Ship the help change and its tests in the same pull request, and fill in the
`Help:` line of the description: what you updated, or why nothing needed to.

Never overwrite text an editor published in the app. Change the built-in text,
and `/help` lists the published version for someone to look at again.

`client/tests/unit/help.test.ts` fails when a new page has no help topic or a
help link points nowhere. How to write a topic: `docs/help/README.md`.
