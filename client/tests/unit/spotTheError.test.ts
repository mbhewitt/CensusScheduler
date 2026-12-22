import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formProblems,
  type GameState,
  type Turn,
} from "../../src/lib/samplingGame";
import {
  type Case,
  caught,
  cleanSpot,
  KINDS,
  level,
  makeCase,
  MISTAKES,
  newSpot,
  record,
  spotComplete,
  type SpotState,
} from "../../src/lib/spotTheError";
import { checkCopy } from "../../src/lib/styleCheck";

// the sampling game's own form checker, as a second opinion on each case
const problems = (c: Case) =>
  formProblems(
    c.gate ? "gate" : "airport",
    { lane: c.lane, shift: c.shift } as GameState,
    { number: c.number } as Turn,
    c.forms,
    c.want
  );

const cases = () => {
  const out: [SpotState, Case][] = [];
  for (let seed = 1; seed <= 60; seed++) {
    let s: SpotState = { cases: 0, found: [], missed: {}, seed };
    for (let i = 0; i < 30; i++) {
      const c = makeCase(s);
      out.push([s, c]);
      s = record(
        s,
        c,
        c.planted.map((_, k) => k),
        0
      );
    }
  }
  return out;
};

test("what is planted is what is wrong, and nothing else", () => {
  const seen = new Set<string>();
  for (const [s, c] of cases()) {
    const what = JSON.stringify({ planted: c.planted, s: s.cases, c });
    c.planted.forEach((p) => seen.add(p.kind));
    assert.deepEqual(makeCase(s), c, "same state, same case");
    assert.ok(!c.gate || (c.lane >= 1 && c.lane <= 5), what); // lanes sampled
    if (c.planted.some((p) => p.field === "extra" || p.field === "missing")) {
      assert.equal(c.planted.length, 1, what);
      assert.notEqual(c.forms.length, c.want.length, what);
      continue;
    }
    const found = problems(c);
    for (const p of c.planted)
      assert.ok(
        found.some(
          (x) => x.field === p.field && (x.form < 0 || p.forms.includes(x.form))
        ),
        what
      );
    for (const x of found)
      assert.ok(
        c.planted.some(
          (p) => p.field === x.field && (x.form < 0 || p.forms.includes(x.form))
        ),
        what
      );
    const spots = c.planted.flatMap((p) =>
      p.forms.map((f) => `${f}.${p.field}`)
    );
    assert.equal(new Set(spots).size, spots.length, what);
  }
  assert.deepEqual(
    KINDS.filter((k) => !seen.has(k)),
    []
  );
});

test("the ramp: example, guided one at a time, then harder", () => {
  let clean = 0;
  for (const [s, c] of cases()) {
    const lvl = level(s.cases);
    if (lvl === "example" || lvl === "guided") {
      assert.ok(c.gate);
      assert.equal(c.planted.length, 1);
    }
    if (lvl === "solo" && !c.planted.length) clean++;
  }
  assert.ok(clean, "some cases have nothing wrong");
});

test("a player who catches everything finishes; tapping everything doesn't", () => {
  let s = { ...newSpot(() => 0.42), cases: 1 };
  for (let i = 0; i < 40 && !spotComplete(s); i++) {
    const c = makeCase(s);
    s = record(
      s,
      c,
      c.planted.map((_, k) => k),
      0
    );
  }
  assert.ok(spotComplete(s), `${s.cases} cases, ${s.found}`);
  assert.deepEqual(cleanSpot(s), s);

  const first = { ...newSpot(() => 0.42), cases: 1 };
  const c = makeCase(first);
  const got = c.planted.map((_, k) => k);
  assert.deepEqual(record(first, c, got, 9).found, []);
  assert.equal(record(first, c, [], 0).missed[c.planted[0].kind], 1);
});

test("a tap only catches the mistake on that form", () => {
  const [, c] = cases().find(
    ([, x]) => x.forms.length > 1 && x.planted[0]?.forms.length === 1
  )!;
  const [p] = c.planted;
  assert.equal(caught(c, p.field, p.forms[0]), 0);
  const elsewhere = c.forms.findIndex(
    (_, i) => !c.planted.some((q) => q.forms.includes(i))
  );
  if (elsewhere >= 0) assert.equal(caught(c, p.field, elsewhere), -1);
});

test("saved state is checked, and the copy is clean", () => {
  for (const junk of [null, 1, {}, { cases: -1, found: [], missed: {} }])
    assert.equal(cleanSpot(junk), null);
  assert.deepEqual(
    cleanSpot({
      cases: 2,
      found: ["lane", "lane", "nope"],
      missed: { nope: 1, port: 2 },
      seed: 7,
    }),
    { cases: 2, found: ["lane"], missed: { port: 2 }, seed: 7 }
  );
  const stories = cases().map(([, c]) => c.story);
  for (const text of [
    ...Object.values(MISTAKES).flatMap((m) => [m.name, m.rule]),
    ...stories,
  ])
    assert.deepEqual(checkCopy(text), [], text);
});
