import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkForm,
  cleanState,
  endTurn,
  type GameModule,
  isComplete,
  newState,
  nextTurn,
  SCENARIOS,
} from "../../src/lib/samplingGame";

// play perfectly with a fixed seed: every scenario comes up, the module
// completes, every step has a right answer and (choices) a wrong one, and the
// expected form is what checkForm accepts
for (const m of ["gate", "airport"] as GameModule[]) {
  test(`${m}: a perfect player completes every scenario`, () => {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    let s = newState(r);
    for (let i = 0; i < 400 && !isComplete(m, s); i++) {
      const t = nextTurn(m, s, r);
      for (const step of t.steps) {
        if (step.kind === "choice") {
          assert.ok(
            step.choices.some((c) => c.ok),
            t.scenario
          );
          assert.ok(
            step.choices.some((c) => !c.ok),
            t.scenario
          );
        } else {
          assert.deepEqual(checkForm(step.expect, step.expect), []);
          if (m === "gate") assert.equal(step.expect.number, s.clicker + 1);
        }
      }
      s = endTurn(
        m,
        s,
        t,
        t.steps.map(() => true)
      );
    }
    assert.ok(isComplete(m, s), JSON.stringify(s.done));
    assert.deepEqual(cleanState(m, s), s);
  });
}

test("gate: sample on multiples of the interval; ignored vehicles aren't clicked", () => {
  const s = { ...newState(), clicker: 0, interval: 3 };
  for (let i = 0; i < 50; i++) {
    const t = nextTurn("gate", s);
    const act = t.steps[1];
    if (!t.counted) assert.match(t.scenario, /^g\.ignore/);
    else if (act.kind === "choice") {
      const right = act.choices.find((c) => c.ok)!.text;
      assert.equal(right, "Wave it through"); // clicker 1 isn't a multiple of 3
    }
  }
});

test("form check names the wrong fields; cleanState rejects junk", () => {
  const e = {
    lane: 2,
    mark: "Adult" as const,
    number: 30,
    person: [2, 3] as [number, number],
    port: "Gate" as const,
    shift: "Mon AM",
  };
  assert.equal(checkForm(e, { ...e, lane: 3, person: [1, 3] }).length, 2);
  assert.equal(
    cleanState("gate", { ...newState(), done: { "x.nope": 1 } }),
    null
  );
  assert.equal(cleanState("gate", { ...newState(), interval: 8 }), null);
  assert.ok(Object.keys(SCENARIOS.airport).every((k) => k.startsWith("a.")));
});
