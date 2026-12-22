import assert from "node:assert/strict";
import { test } from "node:test";

import {
  linesFor,
  missedPoints,
  POINTS,
  pointsFor,
  type Site,
} from "../../src/lib/samplingSpeech";

const spoken = (site: Site) =>
  linesFor(site)
    .map((l) => l.text)
    .join(" ");

test("the Gate script has the words the course says must be there", () => {
  const gate = spoken("gate");
  assert.match(gate, /put your vehicle in PARK/);
  assert.match(gate, /voluntary/);
  assert.match(gate, /confidential/);
  assert.match(gate, /How many of you are in the car\?/);
});

test("the Airport script drops PARK and the headcount only", () => {
  assert.doesNotMatch(spoken("airport"), /PARK|How many/);
  assert.equal(linesFor("airport").length, linesFor("gate").length - 1);
  assert.deepEqual(
    pointsFor("gate")
      .map((p) => p.id)
      .filter((id) => !pointsFor("airport").some((p) => p.id === id)),
    ["park", "count"]
  );
});

test("every point can be shown in its site's script", () => {
  for (const site of ["gate", "airport"] as const) {
    const lines = new Set(linesFor(site).map((l) => l.id));
    for (const p of pointsFor(site)) assert.ok(lines.has(p.line), p.id);
  }
  assert.equal(new Set(POINTS.map((p) => p.id)).size, POINTS.length);
});

test("missed points are the unticked ones", () => {
  const all = pointsFor("gate").map((p) => p.id);
  assert.deepEqual(missedPoints("gate", all), []);
  assert.deepEqual(
    missedPoints(
      "gate",
      all.filter((id) => id !== "voluntary")
    ).map((p) => p.id),
    ["voluntary"]
  );
  assert.equal(missedPoints("airport", []).length, pointsFor("airport").length);
});
