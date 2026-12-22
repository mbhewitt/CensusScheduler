import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkForms,
  cleanState,
  consent,
  endTurn,
  formProblems,
  keyBeats,
  scenarioFields,
  type FormFields,
  type GameModule,
  type GameState,
  isComplete,
  newState,
  nextTurn,
  opening,
  type Turn,
} from "../../src/lib/samplingGame";
import { checkCopy } from "../../src/lib/styleCheck";

// the forms a careful sampler writes for a turn
const perfect = (m: GameModule, s: GameState, t: Turn): FormFields[] =>
  t.want.map((mark, i) => ({
    lane: m === "gate" ? s.lane : null,
    mark,
    number: t.number,
    person:
      m === "gate" && t.want[0] !== "Skip" && t.want[0] !== "Vehicle Veto"
        ? [i + 1, t.want.length]
        : [null, null],
    port: m === "gate" ? "Gate" : "Airport",
    shift: s.shift,
  }));

// a perfect player with a fixed seed: every situation comes up and the module
// completes; every conversation step has a good line and a bad one (with a
// reason and a reaction); the right forms pass the check
for (const m of ["gate", "airport"] as GameModule[]) {
  test(`${m}: a perfect player completes every situation`, () => {
    let seed = 11;
    const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    let s = newState(r);
    for (let i = 0; i < 300 && !isComplete(m, s); i++) {
      const t = nextTurn(m, s, r);
      if (m === "gate" && t.move !== "noclick" && t.scenario !== "g.skip") {
        assert.equal(t.number, s.clicker + 1);
        assert.equal(t.move === "sample", t.number % s.interval === 0);
      }
      // editorial style (Chipper 11/30): the Burn capitalized, acronyms spelled out
      const lines = [
        ...t.arrival,
        ...t.outro,
        ...t.beats.flatMap((b) => b.npc),
      ].map((l) => l.text);
      for (const text of [
        ...lines,
        ...t.beats.flatMap((b) =>
          b.options.flatMap((o) => [o.text, o.why ?? "", o.react ?? ""])
        ),
      ]) {
        assert.deepEqual(checkCopy(text), [], text);
        assert.doesNotMatch(text, /\bburn\b/, text);
      }
      for (const b of t.beats) {
        assert.ok(
          b.options.some((o) => o.ok),
          t.scenario
        );
        const bad = b.options.filter((o) => !o.ok);
        assert.ok(bad.length && bad.every((o) => o.why && o.react), t.scenario);
      }
      assert.equal(t.want.length, t.forms, t.scenario);
      assert.deepEqual(checkForms(m, s, t, perfect(m, s, t)), [], t.scenario);
      s = endTurn(m, s, t, true);
    }
    assert.ok(isComplete(m, s), JSON.stringify(s.done));
    assert.deepEqual(cleanState(m, s), s);
  });
}

test("airport: someone to ignore who holds a card gets a Skip form", () => {
  let seed = 5;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const s = newState(r);
  let t = nextTurn("airport", s, r);
  while (t.scenario !== "a.ignore.skip") t = nextTurn("airport", s, r);
  assert.equal(t.move, "pass");
  assert.equal(t.forms, 1);
  assert.deepEqual(t.want, ["Skip"]);
  // the card is used up, so the next card is one interval on
  assert.equal(endTurn("airport", s, t, true).card, s.card + s.interval);
});

test("gate: ignored vehicles aren't clicked; the count stays true", () => {
  const s = { ...newState(), clicker: 4, interval: 3 };
  for (let i = 0; i < 60; i++) {
    const t = nextTurn("gate", s);
    const after = endTurn("gate", s, t, false);
    if (t.move === "noclick") {
      assert.match(t.scenario, /^g\.ignore/);
      assert.equal(after.clicker, 4);
    } else {
      assert.equal(t.move, "click"); // 5 isn't a multiple of 3
      assert.equal(after.clicker, 5);
    }
  }
});

test("form check: wrong fields, marks and person counters are named", () => {
  let seed = 3;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const s = { ...newState(r), clicker: 1, interval: 2 };
  let t = nextTurn("gate", s, r);
  while (t.forms < 2 || t.want[0] !== "") t = nextTurn("gate", s, r);
  const good = perfect("gate", s, t);
  assert.equal(
    checkForms(
      "gate",
      s,
      t,
      good.map((f) => ({ ...f, person: [1, good.length] }))
    ).length,
    1
  );
  assert.equal(
    checkForms(
      "gate",
      s,
      t,
      good.map((f, i) => (i ? f : { ...f, mark: "Adult" }))
    ).length,
    1
  );
  assert.equal(
    checkForms(
      "gate",
      s,
      t,
      good.map((f) => ({ ...f, lane: 9, number: 99 }))
    ).length,
    2
  );
  // each problem names its form (Mew 11/30)
  const oneOff = good.map((f, i) => (i === 1 ? { ...f, lane: 9 } : f));
  assert.deepEqual(
    formProblems("gate", s, t, oneOff).map((p) => p.form),
    [1]
  );
  const dupes = good.map((f) => ({
    ...f,
    person: [1, good.length] as [number, number],
  }));
  assert.ok(formProblems("gate", s, t, dupes).every((p) => p.form >= 0));
  // an unknown or retired situation is dropped, the progress kept
  assert.deepEqual(
    cleanState("gate", { ...newState(), done: { "g.won": 9, "g.full": 2 } })
      ?.done,
    { "g.full": 2 }
  );
  assert.equal(
    cleanState("gate", { ...newState(), done: { "g.full": -1 } }),
    null
  );
  assert.equal(cleanState("gate", { ...newState(), interval: 8 }), null);
});

// Mew 11/30: training stresses the survey is voluntary AND confidential, so
// every acceptable opening/consent line says both
test("opening and consent lines say voluntary and confidential", () => {
  for (let i = 0; i < 30; i++) {
    for (const o of [
      ...opening(Math.random, true),
      ...opening(Math.random, false),
      ...consent(Math.random),
    ]) {
      if (o.ok) {
        assert.match(o.text, /voluntary/, o.text);
        assert.match(o.text, /confidential/, o.text);
      }
    }
  }
});

// Mew 11/30: a form fix only matters to situations about that part
test("scenarioFields", () => {
  assert.deepEqual(scenarioFields("g.q.ticket"), []);
  assert.deepEqual(scenarioFields("g.full"), ["person"]);
  assert.deepEqual(scenarioFields("g.veto.adult"), ["mark", "person"]);
  assert.deepEqual(scenarioFields("a.skip"), ["mark", "person"]);
});

// Mew 11/30: at most 2 of a situation once it's right, 3 if never; a
// situation counts on the step it's about
test("repeat caps and key steps", () => {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const m of ["gate", "airport"] as GameModule[]) {
    let s = newState(r);
    const seen: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const t = nextTurn(m, s, r);
      seen[t.scenario] = (seen[t.scenario] ?? 0) + 1;
      s = endTurn(m, s, t, false); // never right
    }
    for (const [id, c] of Object.entries(seen))
      if (!["g.pass", "g.full", "a.full"].includes(id))
        assert.ok(
          c <= (id === "g.veto.full" ? 4 : 3),
          `${id} came up ${c} times`
        );
    assert.ok(isComplete(m, s));
  }
  let s = newState(r);
  let t = nextTurn("gate", s, r);
  for (let i = 0; i < 300 && t.scenario !== "g.q.ticket"; i++) {
    s = endTurn("gate", s, t, true);
    t = nextTurn("gate", s, r);
  }
  assert.equal(t.scenario, "g.q.ticket");
  assert.equal(keyBeats(t).length, 1);
});

// tester 11/30: no two special situations in a row; the off-topic 4th line
// only on the hello; "are you cops?" is how they pull up; kids fill one out
test("gate: specials spaced out; off-topic lines only at hello", () => {
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  let s = newState(r);
  let prev = "";
  const special = /ignore|skip|drivethrough/;
  for (let i = 0; i < 400; i++) {
    const t = nextTurn("gate", s, r);
    assert.ok(!(special.test(prev) && special.test(t.scenario)), t.scenario);
    t.beats.slice(1).forEach((b) => assert.ok(b.options.length <= 3));
    if (t.scenario === "g.q.leo") assert.ok(t.beats[0].key);
    if (t.scenario === "g.kid") {
      assert.ok(t.cast.some((p) => p.kid));
      assert.ok(t.want.every((w) => w === ""));
    }
    prev = t.scenario;
    s = endTurn("gate", s, t, true);
  }
});
