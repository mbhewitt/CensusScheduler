import assert from "node:assert/strict";
import { test } from "node:test";

import { PARTS, TOUR, TOUR_IDS } from "../../src/lib/databeastTour";
import { cleanMastered, hasAll } from "../../src/lib/masteredSet";

test("each question has one right answer among real choices", () => {
  assert.equal(new Set(TOUR_IDS).size, TOUR.length);
  const parts = PARTS.map((p) => p.part);
  for (const item of TOUR) {
    if (item.kind === "pick") {
      assert.equal(item.choices.filter((c) => c.ok).length, 1, item.id);
    }
    if (item.kind === "tap") {
      assert.ok(item.options.includes(item.answer), item.id);
      for (const o of item.options) assert.ok(parts.includes(o), item.id);
    }
  }
});

test("completion needs the look around and every question", () => {
  const clean = cleanMastered(TOUR_IDS);
  assert.equal(hasAll(TOUR_IDS)(clean({ done: ["look"] })!), false);
  assert.equal(hasAll(TOUR_IDS)(clean({ done: TOUR_IDS })!), true);
});
