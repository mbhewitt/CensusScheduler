import { strict as assert } from "node:assert";
import { test } from "node:test";

import { mergeReview } from "../../src/lib/reviewMerge";

const none = { notes: "", rating: null };
const stored = { notes: "Kept the tarp line moving", rating: 4 };

test("#746: an unchanged review is edited as usual", () => {
  const next = { notes: "Rewritten", rating: 2 };
  assert.deepEqual(mergeReview(stored, stored, next, "Ann"), next);
  assert.deepEqual(mergeReview(stored, undefined, next, "Ann"), next);
  assert.deepEqual(mergeReview(next, none, next, "Ann"), next);
});

test("#746: a late review goes under the stored one, once", () => {
  const late = { notes: "Arrived with spare pencils", rating: 2 };
  const merged = mergeReview(stored, none, late, "Ann");
  assert.equal(merged.rating, 4);
  assert.equal(
    merged.notes,
    "Kept the tarp line moving\n\nAlso from Ann (rating: Needs coaching):\nArrived with spare pencils"
  );
  // the same send again changes nothing
  assert.deepEqual(mergeReview(merged, none, late, "Ann"), merged);
});

test("#746: a late save with nothing new keeps the stored review", () => {
  assert.deepEqual(mergeReview(stored, none, none, "Ann"), stored);
  const rated = mergeReview(
    { notes: "Kept", rating: null },
    none,
    { notes: "", rating: 3 },
    "Ann"
  );
  // no rating stored yet: the late one simply lands
  assert.deepEqual(rated, { notes: "Kept", rating: 3 });
});
