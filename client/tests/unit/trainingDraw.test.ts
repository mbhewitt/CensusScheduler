import assert from "node:assert/strict";
import { test } from "node:test";

import { drawMixed } from "@/lib/trainingDraw";

test("a mixed draw takes turns between topics and repeats for a seed", () => {
  const groups = [
    ["a1", "a2", "a3", "a4"],
    ["b1", "b2"],
    ["c1", "c2", "c3"],
    [],
  ];
  const drawn = drawMixed(groups, 6, 42);
  assert.deepEqual(drawn, drawMixed(groups, 6, 42));
  assert.equal(new Set(drawn).size, 6);
  // two from each topic, never the same topic twice running
  assert.deepEqual(drawn.map((q) => q[0]).sort(), [..."aabbcc"]);
  drawn.slice(1).forEach((q, i) => assert.notEqual(q[0], drawn[i][0]));
  assert.equal(drawMixed(groups, 99, 7).length, 9);
  assert.deepEqual(drawMixed([], 3, 1), []);
});
