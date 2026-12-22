import { strict as assert } from "node:assert";
import { test } from "node:test";

import { surveyPhase, todayPacific } from "../../src/lib/surveyPromo.logic";

test("the survey item follows the Man burn (#855)", () => {
  const burn = "2027-09-04";
  assert.equal(surveyPhase(undefined, "2027-09-04"), null);
  assert.equal(surveyPhase(burn, "2027-05-01"), "before");
  assert.equal(surveyPhase(burn, "2027-09-03"), "before");
  assert.equal(surveyPhase(burn, "2027-09-04"), "open");
  assert.equal(surveyPhase(burn, "2027-10-16"), "open");
  assert.equal(surveyPhase(burn, "2027-10-17"), null);
});

test("today is the Pacific date, not UTC's", () => {
  assert.equal(todayPacific(new Date("2027-09-04T05:00:00Z")), "2027-09-03");
});
