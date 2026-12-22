import assert from "node:assert/strict";
import { test } from "node:test";

import { CheckShift, signupProblems } from "../../lib/signupChecks";

const shift = (date: string, patch: Partial<CheckShift> = {}): CheckShift => ({
  date,
  end: `${date} 14:00`,
  max: null,
  minCsp: null,
  missingRole: null,
  onPlaya: true,
  points: 4,
  position: "Sampler",
  positionTypeId: 1,
  start: `${date} 10:00`,
  ...patch,
});
const rules = (input: Partial<Parameters<typeof signupProblems>[0]>) =>
  signupProblems({
    arrivalDate: null,
    sapDate: null,
    shifts: [],
    ...input,
  }).map((p) => p.rule);

test("arrival against the first shift", () => {
  const shifts = [shift("2026-08-27")];
  assert.deepEqual(rules({ arrivalDate: "2026-08-26", shifts }), []);
  assert.deepEqual(rules({ arrivalDate: "2026-08-27", shifts }), [
    "arrival-same-day",
  ]);
  assert.deepEqual(rules({ arrivalDate: "2026-08-28", shifts }), [
    "arrival-after-shift",
  ]);
  // an off-playa meeting weeks earlier is not a clash
  assert.deepEqual(
    rules({
      arrivalDate: "2026-08-28",
      shifts: [shift("2026-06-01", { onPlaya: false })],
    }),
    []
  );
});

test("SAP date against arrival and the first shift", () => {
  assert.deepEqual(
    rules({
      arrivalDate: "2026-08-25",
      sapDate: "2026-08-27",
      shifts: [shift("2026-08-27")],
    }),
    ["arrival-before-sap", "sap-after-shift"]
  );
});

test("touching shifts are fine, overlapping ones are not", () => {
  const morning = shift("2026-08-27", { positionTypeId: 2 });
  const after = shift("2026-08-27", {
    end: "2026-08-27 18:00",
    start: "2026-08-27 14:00",
  });
  assert.deepEqual(rules({ shifts: [morning, after] }), []);
  assert.deepEqual(rules({ shifts: [morning, shift("2026-08-27")] }), [
    "overlap",
  ]);
});

test("position limits, CSP minimum and missing role", () => {
  const tour = (date: string) =>
    shift(date, { max: 1, minCsp: 1, points: 0, position: "Art Tour" });
  assert.deepEqual(
    rules({ shifts: [tour("2026-08-31"), tour("2026-09-01")] }),
    ["max-per-volunteer", "min-csp"]
  );
  assert.deepEqual(
    rules({ shifts: [shift("2026-08-31", { missingRole: "Trained" })] }),
    ["role-required"]
  );
});
