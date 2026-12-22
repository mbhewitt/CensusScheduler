import { test } from "node:test";
import assert from "node:assert/strict";

import { formatDateName, spellDateName } from "../../src/utils/formatDateTime";
import { buildRequiredDays } from "../../lib/sapStatus";

test("every event day code is spelled out", () => {
  const spelled = {
    EarlyThur: "Pre-event Thursday",
    EarlyFri: "Pre-event Friday",
    EarlyMan: "Pre-event Saturday",
    PreSun: "Pre-event Sunday",
    PreThur: "Pre-event Thursday",
    OpenSun: "Opening Sunday",
    Mon: "Monday",
    Thur: "Thursday",
    BurnSat: "Man Burn Saturday",
    TempleSun: "Temple Burn Sunday",
    PostMon: "Post-event Monday",
    PostWed: "Post-event Wednesday",
  };
  for (const [code, label] of Object.entries(spelled)) {
    assert.equal(spellDateName(code), label);
  }
});

test("a name that is not a day code is left alone", () => {
  assert.equal(spellDateName("Training"), "Training");
  assert.equal(spellDateName("Volunteer mixer"), "Volunteer mixer");
});

test("date labels and SAP day requirements carry no short codes", () => {
  assert.equal(
    formatDateName("2026-09-08", "PostTue"),
    "Sep 08 - Post-event Tuesday"
  );
  assert.equal(
    buildRequiredDays("PreFri", {})[0].label,
    "Pre-event Saturday, or Opening Sunday, or a Monday/Tuesday shift"
  );
});
