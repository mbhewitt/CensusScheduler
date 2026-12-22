import assert from "node:assert/strict";
import { test } from "node:test";

import { ROUND_IDS, ROUNDS } from "../../src/lib/shiftTimeline";
import { isNext } from "../../src/lib/tapOrder";

test("every round is offered mixed up and has a source", () => {
  assert.equal(new Set(ROUND_IDS).size, ROUNDS.length);
  for (const r of ROUNDS) {
    assert.ok(r.cite && r.topic, r.id);
    assert.equal(new Set(r.steps.map((s) => s.id)).size, r.steps.length, r.id);
    const ranks = r.steps.map((s) => s.rank);
    assert.notDeepEqual(ranks, [...ranks].sort((a, b) => a - b), r.id);
  }
});

test("steps the sources don't order can go either way", () => {
  const close = ROUNDS.find((r) => r.id === "close")!.steps;
  assert.equal(isNext(close, [], "call"), true);
  assert.equal(isNext(close, [], "tops"), false);
  assert.equal(isNext(close, ["call"], "tops"), true);
  assert.equal(isNext(close, ["call"], "sweep"), true);
  assert.equal(isNext(close, ["call", "sweep"], "cross"), false);
  assert.equal(isNext(close, ["call", "sweep", "tops"], "cross"), true);
});
