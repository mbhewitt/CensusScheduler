import assert from "node:assert/strict";
import { test } from "node:test";

import {
  auditField,
  isRepeated,
  sentences,
  uncovered,
} from "../../src/lib/descriptionAudit";

const REFERENCE = `Gate Sampling takes place at the entrance to the city.
Samplers hand out surveys to drivers. Wear closed-toe shoes.`;

test("sentences are read from editor HTML and old plain text alike", () => {
  assert.deepEqual(
    sentences("<p>One. Two.</p><ul><li><p>Three</p></li></ul>"),
    ["One.", "Two.", "Three"]
  );
  assert.deepEqual(sentences("- **Four**\n---"), ["Four"]);
});

test("each sentence is same, reworded or not in the reference", () => {
  const result = auditField(
    "<p>Wear closed-toe shoes. Samplers hand out surveys to walkers. Bring a kite.</p>",
    REFERENCE
  );
  assert.deepEqual(
    result.map((r) => r.status),
    ["same", "changed", "missing"]
  );
  assert.match(result[1].html ?? "", /<del>drivers\.<\/del>/);
  assert.match(result[1].html ?? "", /<ins>walkers\.<\/ins>/);
});

test("reference sentences no field says are listed", () => {
  assert.deepEqual(
    uncovered(["Wear closed-toe shoes.", null], REFERENCE),
    sentences(REFERENCE).slice(0, 2)
  );
});

test("the same text pasted into two fields is found", () => {
  assert.equal(
    isRepeated(
      "Samplers hand out surveys.",
      "<p>Samplers hand out surveys.</p>"
    ),
    true
  );
  assert.equal(
    isRepeated("Samplers hand out surveys.", "Tamers slow the cars."),
    false
  );
  assert.equal(isRepeated("", "Tamers slow the cars."), false);
});
