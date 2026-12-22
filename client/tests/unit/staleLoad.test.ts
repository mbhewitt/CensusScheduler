import assert from "node:assert/strict";
import { test } from "node:test";

import { hasNothingToShow, isStale } from "../../src/utils/staleLoad";

const failed = new TypeError("Failed to fetch");

// #1118: a failed refresh must not take away what is on screen
test("an error takes the screen only when nothing has loaded", () => {
  assert.equal(hasNothingToShow([[failed, undefined]]), true);
  assert.equal(isStale([[failed, undefined]]), false);
  for (const loaded of [[], {}, null, 0]) {
    assert.equal(hasNothingToShow([[failed, loaded]]), false);
    assert.equal(isStale([[failed, loaded]]), true);
  }
  assert.equal(hasNothingToShow([[undefined, undefined]]), false);
});

test("with two reads, only one that failed and has nothing counts", () => {
  // one refresh failed, the other read is still on its first load
  const loading: [unknown, unknown] = [undefined, undefined];
  assert.equal(hasNothingToShow([[failed, []], loading]), false);
  assert.equal(hasNothingToShow([[failed, undefined], [undefined, []]]), true);
});
