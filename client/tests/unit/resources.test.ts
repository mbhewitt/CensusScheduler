import assert from "node:assert/strict";
import { test } from "node:test";

import { peakUse } from "../../src/lib/resources.logic";

const at = (from: number, to: number, quantity = 1) => ({
  end: `2031-08-30 ${String(to).padStart(2, "0")}:00`,
  quantity,
  start: `2031-08-30 ${String(from).padStart(2, "0")}:00`,
});

test("counts what is out at the same moment, not everything that touches", () => {
  // 9-11 and 11-13 never meet, though both meet 10-12
  assert.equal(peakUse(at(10, 12), [at(9, 11), at(10, 12), at(11, 13)]), 2);
  assert.equal(peakUse(at(10, 12), [at(9, 11, 3), at(11, 13, 2)]), 3);
});

test("back-to-back shifts share a unit", () => {
  assert.equal(peakUse(at(9, 11), [at(9, 11), at(11, 13)]), 1);
});

test("nothing booked, or no times, is nothing in use", () => {
  assert.equal(peakUse(at(9, 11), []), 0);
  assert.equal(peakUse({ end: "", start: "" }, [at(9, 11)]), 0);
});
