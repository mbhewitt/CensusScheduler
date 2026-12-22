import assert from "node:assert/strict";
import { test } from "node:test";

import { isDraftPath, jsonDiff } from "../../src/lib/drafts";

test("diff: changed leaves only, by path; new and removed keys show", () => {
  assert.deepEqual(
    jsonDiff(
      {
        information: { name: "Gate", isCore: false },
        timeList: [{ slots: 4 }],
      },
      {
        information: { name: "Gate", isCore: true },
        timeList: [{ slots: 4 }, { slots: 2 }],
      }
    ),
    [
      { after: "true", before: "false", key: "information.isCore" },
      { after: "2", before: null, key: "timeList.1.slots" },
    ]
  );
  assert.deepEqual(jsonDiff(null, { name: "New" }), [
    { after: "New", before: null, key: "name" },
  ]);
  assert.deepEqual(jsonDiff({ a: 1 }, { a: 1 }), []);
});

test("only setup routes are drafted", () => {
  for (const p of [
    "/api/shifts/types",
    "/api/shifts/types/12",
    "/api/shifts/types/12/times/-3",
    "/api/shifts/positions/5",
    "/api/shifts/categories/7",
    "/api/roles/9/display",
    "/api/shift-release?id=4",
    "/api/forms/2",
  ])
    assert.ok(isDraftPath(p), p);
  for (const p of [
    "/api/shifts/12/volunteers",
    "/api/roles/9/volunteers",
    "/api/drafts",
    "/api/forms/2/decisions",
    "/api/shifts/types/12/../../volunteers",
  ])
    assert.ok(!isDraftPath(p), p);
});
