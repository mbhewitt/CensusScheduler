import assert from "node:assert/strict";
import { test } from "node:test";

import { advance, cleanMastered, hasAll } from "../../src/lib/masteredSet";
import { ITEM_IDS, ITEMS } from "../../src/lib/trafficTamer";

test("every situation has one right answer and a source", () => {
  assert.equal(new Set(ITEM_IDS).size, ITEMS.length);
  for (const item of ITEMS) {
    assert.equal(item.choices.filter((c) => c.ok).length, 1, item.id);
    assert.ok(item.why && item.cite && item.topic, item.id);
    // a place question needs a place for every answer
    if (item.scene.zones) {
      assert.deepEqual(item.choices.map((c) => c.zone).sort(), ["a", "b", "c"]);
    }
  }
});

test("a miss goes to the back until it is answered right", () => {
  assert.deepEqual(advance(["a", "b", "c"], false), ["b", "c", "a"]);
  assert.deepEqual(advance(["a", "b", "c"], true), ["b", "c"]);
  assert.deepEqual(advance(["a"], false), ["a"]);
});

test("saved progress keeps only known ids; all of them is complete", () => {
  const clean = cleanMastered(ITEM_IDS);
  assert.equal(clean({ done: "area" }), null);
  assert.equal(clean(null), null);
  assert.deepEqual(clean({ done: ["area", "won", "area"] }), {
    done: ["area"],
  });
  assert.equal(hasAll(ITEM_IDS)({ done: ["area"] }), false);
  assert.equal(hasAll(ITEM_IDS)({ done: [...ITEM_IDS] }), true);
});
