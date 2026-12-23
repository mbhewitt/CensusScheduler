import assert from "node:assert/strict";
import { test } from "node:test";

import { refresherDue } from "../../src/lib/trainingRefresher";

const event = { first: "2027-08-25", last: "2027-09-06" };

test("weeks after finishing a course, once", () => {
  assert.equal(refresherDue("2027-03-01", [], null, event), false);
  assert.equal(refresherDue("2027-03-28", ["2027-03-01"], null, event), false);
  assert.equal(refresherDue("2027-03-29", ["2027-03-01"], null, event), true);
  assert.equal(
    refresherDue("2027-05-01", ["2027-03-01"], "2027-03-29", event),
    false
  );
  // a later course earns its own
  assert.equal(
    refresherDue("2027-05-08", ["2027-03-01", "2027-04-10"], "2027-03-29", null),
    true
  );
});

test("again shortly before the event", () => {
  const done = ["2027-03-01"];
  assert.equal(refresherDue("2027-08-10", done, "2027-03-29", event), false);
  assert.equal(refresherDue("2027-08-11", done, "2027-03-29", event), true);
  assert.equal(refresherDue("2027-08-20", done, "2027-08-12", event), false);
  assert.equal(refresherDue("2027-09-07", done, "2027-03-29", event), false);
  // not the week they took the course
  assert.equal(refresherDue("2027-08-20", ["2027-08-18"], null, event), false);
  // no dates entered for the year yet
  assert.equal(refresherDue("2027-08-11", done, "2027-03-29", null), false);
});
