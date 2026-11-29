import assert from "node:assert/strict";
import { test } from "node:test";

import { checkCopy } from "../../src/lib/styleCheck";

const msgs = (t: string) => checkCopy(t).map((i) => i.message);

test("clean copy passes", () => {
  assert.deepEqual(
    msgs(
      "Before the Burn, earn a Setup Access Pass (SAP). Your SAP arrives by email."
    ),
    []
  );
});

test("grammar rules", () => {
  const issues = checkCopy("See  you at the the gate , i think.");
  assert.deepEqual(
    issues.map((i) => [i.message, i.suggestion]),
    [
      ['Repeated word "the"', "the"],
      ["Extra spaces", " "],
      ["Space before punctuation", "gate,"],
      ['Capitalize "I"', " I"],
    ]
  );
});

test("Burn capitalized; acronym spelled out on first use", () => {
  assert.deepEqual(msgs("After the burn, check your CSP."), [
    'Capitalize "Burn" (the event)',
    'Spell out "CSP" on first use: Census Shift Points (CSP)',
  ]);
  assert.deepEqual(msgs("A burn barrel is not the Burn."), []);
});
