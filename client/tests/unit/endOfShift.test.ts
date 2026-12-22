import assert from "node:assert/strict";
import { test } from "node:test";

import { TASK_IDS, TASKS } from "../../src/lib/endOfShift";
import { cleanMastered, hasAll } from "../../src/lib/masteredSet";
import { isNext } from "../../src/lib/tapOrder";

test("every task can be answered and has a source", () => {
  assert.equal(new Set(TASK_IDS).size, TASKS.length);
  for (const t of TASKS) {
    assert.ok(t.cite && t.topic, t.id);
    if (t.kind === "pick") {
      assert.equal(t.choices.filter((c) => c.ok).length, 1, t.id);
    }
    if (t.kind === "order") {
      // offered mixed up, and one right order
      const ranks = t.steps.map((s) => s.rank);
      assert.equal(new Set(ranks).size, ranks.length, t.id);
      assert.notDeepEqual(ranks, [...ranks].sort((a, b) => a - b), t.id);
    }
  }
});

test("only the lowest number left can go next", () => {
  const bundles = TASKS.find((t) => t.id === "bundles");
  assert.ok(bundles?.kind === "order");
  assert.equal(isNext(bundles.steps, [], "c3"), true);
  assert.equal(isNext(bundles.steps, [], "c6"), false);
  assert.equal(isNext(bundles.steps, ["c3"], "c6"), true);
  assert.equal(isNext(bundles.steps, ["c3"], "c3"), false);
});

test("saved progress keeps only known tasks", () => {
  assert.deepEqual(cleanMastered(TASK_IDS)({ done: ["keep", "x"] }), {
    done: ["keep"],
  });
  assert.equal(hasAll(TASK_IDS)({ done: [...TASK_IDS] }), true);
});
