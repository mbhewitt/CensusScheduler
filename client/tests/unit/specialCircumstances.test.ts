import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cleanSpecial,
  LEAD,
  MIXED,
  mixedQueue,
  newSpecial,
  nextQueue,
  PARTNER,
  record,
  roundQueue,
  ROUNDS,
  SCENES,
  specialComplete,
  WORKED,
} from "../../src/lib/specialCircumstances";
import { checkCopy } from "../../src/lib/styleCheck";

const copy = (text: string) => assert.deepEqual(checkCopy(text), [], text);

test("every scene is playable and says where its rule comes from", () => {
  assert.equal(new Set(SCENES.map((s) => s.id)).size, SCENES.length);
  for (const s of SCENES) {
    assert.match(s.cite, /^(Guide|Course): /, s.id);
    [s.title, s.setup, s.tip, s.rule].forEach(copy);
    for (const b of s.beats) {
      const speaker = b.npc[0].by;
      for (const by of [speaker, b.reactBy ?? speaker])
        assert.ok(by === LEAD || by === PARTNER || s.cast[by], `${s.id} ${by}`);
      [b.npc[0].text, b.then].forEach(copy);
      assert.equal(
        new Set(b.options.map((o) => o.text)).size,
        b.options.length,
        s.id
      );
      assert.ok(
        b.options.some((o) => o.ok),
        s.id
      );
      const bad = b.options.filter((o) => !o.ok);
      assert.ok(bad.length && bad.every((o) => o.why && o.react), s.id);
      b.options.forEach((o) =>
        [o.text, o.why ?? "", o.react ?? ""].forEach(copy)
      );
    }
  }
  assert.ok(WORKED.options.every((o) => o.why));
  assert.ok(WORKED.options.some((o) => !o.ok));
});

test("a slip comes back until it is handled right the first time", () => {
  const round = ROUNDS[0];
  let s = newSpecial();
  let queue = roundQueue(round, s);
  const [first] = queue;
  // wrong once: it goes to the back of the line and doesn't count
  s = record(s, first, false);
  queue = nextQueue(queue, false);
  assert.equal(queue.at(-1), first);
  assert.ok(!s.done.includes(first));
  assert.equal(s.missed[first], 1);
  while (queue.length) {
    s = record(s, queue[0], true);
    queue = nextQueue(queue, true);
  }
  assert.ok(round.scenes.every((x) => s.done.includes(x.id)));
  assert.ok(!specialComplete(s));
  // a finished round replays whole
  assert.equal(roundQueue(round, s).length, round.scenes.length);
});

test("complete only once every scene is done; mixed leads with slips", () => {
  let s = newSpecial();
  for (const x of SCENES.slice(1)) s = record(s, x.id, true);
  assert.ok(!specialComplete(s));
  s = record(s, SCENES[0].id, true);
  assert.ok(specialComplete(s));
  s = record(record(s, "uniform", false), "uniform", false);
  s = record(s, "cops", false);
  const mixed = mixedQueue(s);
  assert.equal(mixed.length, MIXED);
  assert.deepEqual(mixed.slice(0, 2), ["uniform", "cops"]);
});

test("saved state from the client is checked", () => {
  for (const junk of [null, 1, {}, { done: [] }, { done: "x", missed: {} }])
    assert.equal(cleanSpecial(junk), null);
  assert.equal(cleanSpecial({ done: [], missed: { cops: -1 } }), null);
  assert.deepEqual(
    cleanSpecial({
      done: ["cops", "cops", "won"],
      extra: 1,
      missed: { nope: 3, uniform: 1 },
    }),
    { done: ["cops"], missed: { uniform: 1 } }
  );
});
