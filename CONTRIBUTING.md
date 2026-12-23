# Contributing

## Help is part of every change (#827)

Standing rule, approved by the owner on 2026-12-21.

Every change and every pull request:

1. **Check around the change.** Look at the page you changed, the pages related to it, the links into
   it and out of it, and what the change does downstream: other screens, reports, notifications.
2. **Update the in-app help and the tests in the same pull request.** If people who use the app will
   see no difference, say so in the pull request, and say why.
3. **Read the help as it is published before you change it.** Published help can include edits that
   people made inside the app, and a published edit replaces the built-in text. Keep those edits and
   fit your change around them. If your change and someone's edit disagree, flag it for a person to
   decide. Never overwrite someone's edit silently.
4. **Fill in the Help section of the pull request template.**

A page, dialog or state with no help topic is a gap. Add the topic in the same change that adds the
page, dialog or state.

The built-in help is in `client/src/help/topics/`. `client/tests/unit/help.test.ts` fails when a page
or dialog has none. `docs/help/README.md` says how to add a topic.

The scope of the help itself is in #440. In-app editing of help is #1037.
