import assert from "node:assert/strict";
import { test } from "node:test";

import {
  answerStop,
  cleanWalk,
  newWalk,
  stopById,
  STOPS,
  walkComplete,
  type WalkState,
} from "../../src/lib/shiftWalk";
import { checkCopy } from "../../src/lib/styleCheck";

const right = (s: WalkState) =>
  stopById(s.queue[0])!.options.findIndex((o) => !o.why);
const wrong = (s: WalkState) =>
  stopById(s.queue[0])!.options.findIndex((o) => o.why);

test("every stop has one right answer, a reason and clean copy", () => {
  assert.equal(new Set(STOPS.map((s) => s.id)).size, STOPS.length);
  for (const s of STOPS) {
    assert.equal(s.options.filter((o) => !o.why).length, 1, s.id);
    assert.ok(s.options.length > 1 && s.rule && s.cite, s.id);
    for (const text of [
      s.title,
      s.story,
      s.rule,
      ...s.options.flatMap((o) => [o.text, o.why ?? ""]),
    ])
      assert.deepEqual(checkCopy(text), [], text);
  }
  // the right answer is not always in the same place
  assert.ok(
    new Set(STOPS.map((s) => s.options.findIndex((o) => !o.why))).size > 2
  );
});

test("a clean walk ends after one visit to each stop", () => {
  let s = newWalk();
  for (let i = 0; i < STOPS.length; i++) {
    assert.equal(walkComplete(s), false);
    s = answerStop(s, right(s));
  }
  assert.equal(walkComplete(s), true);
  assert.deepEqual(s.missed, []);
});

test("a missed stop holds you, then comes round again at the end", () => {
  let s = newWalk();
  const first = s.queue[0];
  s = answerStop(s, wrong(s));
  assert.equal(s.queue[0], first);
  s = answerStop(s, right(s));
  assert.equal(s.queue.at(-1), first);
  while (s.queue.length > 1) s = answerStop(s, right(s));
  assert.equal(s.queue[0], first);
  s = answerStop(s, right(s));
  assert.equal(walkComplete(s), true);
  assert.deepEqual(s.missed, [first]);
  // nothing to answer, or no such option: unchanged
  assert.equal(answerStop(s, 0), s);
  const start = newWalk();
  assert.equal(answerStop(start, 9), start);
});

test("saved state is checked", () => {
  for (const junk of [
    null,
    1,
    {},
    { missed: [], queue: ["nowhere"], tried: false },
    { missed: [], queue: ["coat", "coat"], tried: false },
    { missed: [], queue: [], tried: "no" },
  ])
    assert.equal(cleanWalk(junk), null);
  assert.deepEqual(cleanWalk({ ...newWalk(), extra: 1 }), newWalk());
});
