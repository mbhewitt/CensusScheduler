import { strict as assert } from "node:assert";
import crypto from "node:crypto";
import { test } from "node:test";

import {
  answersProblem,
  type EntryField,
  type EntryFormRow,
  keyStep,
  longCsv,
  optionFromKey,
  outlier,
  rekeyDiff,
  wideCsv,
} from "../../src/lib/dataEntry.logic";
import { seal, unseal } from "../../src/lib/entryCrypto";

const fields: EntryField[] = [
  { id: "q1", label: "Age", type: "num", digits: 2, min: 16, max: 99 },
  {
    id: "q2",
    label: "Residence",
    type: "choice",
    options: [
      "NV",
      "CA",
      "a3",
      "a4",
      "a5",
      "a6",
      "a7",
      "a8",
      "a9",
      "a10",
      "Other*",
    ],
  },
  {
    id: "q6",
    label: "Race",
    type: "multi",
    options: ["A", "B", "C", "Other*"],
  },
];

test("keying: a digit picks and advances, bad keys buzz (#734)", () => {
  assert.deepEqual(keyStep(fields[0], "", "3"), { kind: "buffer", buf: "3" });
  assert.deepEqual(keyStep(fields[0], "3", "4"), {
    kind: "commit",
    value: "34",
  });
  assert.deepEqual(keyStep(fields[0], "", "x"), { kind: "reject" });
  assert.deepEqual(keyStep(fields[0], "", "."), { kind: "commit", value: "." });
  assert.deepEqual(keyStep(fields[0], "", "Backspace"), { kind: "back" });
  assert.deepEqual(keyStep(fields[1], "", "2"), { kind: "commit", value: "2" });
  assert.deepEqual(keyStep(fields[1], "", "b"), {
    kind: "commit",
    value: "11",
  });
  assert.deepEqual(keyStep(fields[1], "", "c"), { kind: "reject" });
  assert.equal(optionFromKey("a", 10), 9);
  // multi: digits toggle, Enter commits
  let r = keyStep(fields[2], "", "3");
  r = keyStep(fields[2], r.kind === "buffer" ? r.buf : "", "1");
  assert.deepEqual(r, { kind: "buffer", buf: "1,3" });
  assert.deepEqual(keyStep(fields[2], "1,3", "3"), {
    kind: "buffer",
    buf: "1",
  });
  assert.deepEqual(keyStep(fields[2], "1,3", "Enter"), {
    kind: "commit",
    value: "1,3",
  });
  assert.equal(outlier(fields[0], "12"), true);
  assert.equal(outlier(fields[0], "40"), false);
});

test("the server checks a form against the layout", () => {
  const ok = { q1: "34", q2: "11", q2_text: "Peru", q6: "1,4", q6_text: "x" };
  assert.equal(answersProblem(fields, ok), null);
  assert.equal(answersProblem(fields, { ...ok, q1: "." }), null);
  assert.ok(answersProblem(fields, { ...ok, q1: "345" }));
  assert.ok(answersProblem(fields, { ...ok, q2: "12" }));
  assert.ok(answersProblem(fields, { ...ok, q2: "1" })); // write-in on a plain option
  assert.ok(answersProblem(fields, { ...ok, q6: "4,1" }));
  assert.ok(answersProblem(fields, { ...ok, extra: "1" }));
  assert.ok(answersProblem(fields, { q1: "34" }));
});

test("exports and the blind re-key error rate", () => {
  const envelope = {
    envelopeId: 7,
    lane: "2",
    rekeyOf: null,
    shiftDate: "2027-08-30",
    shiftLabel: "Mon AM",
    site: "Gate",
  };
  const forms: EntryFormRow[] = [
    {
      answers: { q1: "34", q2: "1", q6: "2" },
      envelope,
      formId: 1,
      keyedAt: "t",
      keyedBy: 5,
      seq: 1,
    },
    {
      answers: { q1: ".", q2: "11", q2_text: 'a "b", c', q6: "." },
      envelope,
      formId: 2,
      keyedAt: "t",
      keyedBy: 5,
      seq: 2,
    },
  ];
  const wide = wideCsv(fields, forms).split("\n");
  assert.equal(wide[0], "form,1,2");
  assert.ok(wide.includes('q2_text,,"a ""b"", c"'));
  assert.equal(longCsv(fields, forms).split("\n").length, 1 + 3 + 4);
  assert.deepEqual(
    rekeyDiff(fields, forms, [
      { answers: { q1: "35", q2: "1", q6: "2" }, seq: 1 },
    ]),
    { compared: 3, differing: 1 }
  );
});

test("answers are sealed with AES-256-GCM, bound to their form", () => {
  process.env.ENTRY_DATA_KEY = crypto.randomBytes(32).toString("base64");
  const sealed = seal({ q1: "34" }, "7:1");
  assert.ok(!sealed.toString("latin1").includes('34"'));
  assert.deepEqual(unseal(sealed, "7:1"), { q1: "34" });
  assert.throws(() => unseal(sealed, "7:2")); // moved to another form
  sealed[sealed.length - 1] ^= 1;
  assert.throws(() => unseal(sealed, "7:1")); // tampered
});

test("downloads write text cells as text", () => {
  const envelope = {
    envelopeId: 7,
    lane: "2",
    rekeyOf: null,
    shiftDate: "2027-08-30",
    shiftLabel: "Mon AM",
    site: "Gate",
  };
  const forms: EntryFormRow[] = [
    {
      answers: { q1: "34", q2: "11", q2_text: "=1+1", q6: "." },
      envelope: { ...envelope, lane: "@lane" },
      formId: 1,
      keyedAt: "t",
      keyedBy: 5,
      seq: 1,
    },
  ];
  const wide = wideCsv(fields, forms).split("\n");
  assert.ok(wide.includes("q2_text,'=1+1"));
  assert.ok(wide.includes("lane,'@lane"));
  assert.ok(wide.includes("q1,34"));
  const long = longCsv(fields, forms);
  assert.ok(long.includes(",q2_text,'=1+1"));
  assert.ok(long.includes(",'@lane,"));
});
