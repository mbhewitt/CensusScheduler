# Training courses

**Course content is not kept in this repository (#978).** It is public and its
history is permanent. The app reads courses from the database and a media
directory; `client/training-sample/` is a small made-up course for tests and
for working on the player.

## Loading and saving content

Run from `client/` (in production, inside the app container):

```
yarn training:import <dir> [--dry-run] [--delete]   # files → store
yarn training:export <dir>                          # store → the same files
```

To see the sample course locally: `yarn training:import training-sample`.

The app shows, in this order: a published in-app edit, then what has been
loaded, then any file placed in this folder (git ignores those).

## A content directory

```
index.json              course list
courses/<slug>.json     one file per course
assets/                 pictures and audio
guides/                 PDFs
trainingAnswers.json    { "<slug>": { "<questionId>": <choiceId> } }, server only
trainingWhy.json        optional, stored like the answer keys
```

Files refer to media as `/training/assets/<name>` and `/training/guides/<name>`,
and the app serves them at those URLs.

A course has `overview`, `sections[].lessons` / `sections[].quizzes` and
`ungroupedQuizzes`. Each of these nodes has `id`, `slug`, `title`, `position`,
`image`, `audio`, `attachments`, `blocks` and `updatedAt`. Block types:
`heading`, `paragraph`, `list`, `image`, `quote`, `table`, `document`. Quiz
nodes add `questions[]` with `choices[]`; course files never say which choice
is right. See `client/training-sample/courses/sample.json` for one of each.

Which training code records completion of which course is
`TRAINING_CODE_TO_SLUG` in `client/src/lib/training.ts`.
