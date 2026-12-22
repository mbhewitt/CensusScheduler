import assert from "node:assert/strict";
import { test } from "node:test";

import { getSeasonFor, type ISeasonData } from "../../src/lib/season";

const base: ISeasonData = {
  eventEnd: "2026-09-09",
  eventStart: "2026-08-20",
  nextShift: null,
  openPositions: 0,
  surveyLink: "https://census.burningman.org",
  today: "2026-12-21",
};
const pick = (overrides: Partial<ISeasonData>) => {
  const { season, year } = getSeasonFor({ ...base, ...overrides });
  return `${season} ${year}`;
};

test("Home season follows event dates, open shifts and the survey link", () => {
  // the event wins, open shifts or not
  assert.equal(pick({ today: "2026-08-20" }), "event 2026");
  assert.equal(pick({ openPositions: 3, today: "2026-09-09" }), "event 2026");
  // released shifts ahead: open while there is room, else full
  const next = { nextShift: "2027-08-25 09:00:00", today: "2027-07-01" };
  assert.equal(pick({ ...next, openPositions: 1 }), "open 2027");
  assert.equal(pick(next), "full 2027");
  // after the event, while there's a survey link and it's recent
  assert.equal(pick({ today: "2026-09-10" }), "survey 2026");
  assert.equal(pick({ today: "2026-11-08" }), "survey 2026");
  assert.equal(pick({ surveyLink: "", today: "2026-09-10" }), "off 2027");
  // off season names the next event
  assert.equal(pick({ today: "2026-11-09" }), "off 2027");
  assert.equal(pick({ today: "2027-03-01" }), "off 2027");
  assert.equal(pick({ today: "2028-03-01" }), "off 2028");
  // before an event whose shifts aren't released
  assert.equal(pick({ today: "2026-05-01" }), "off 2026");
  assert.equal(
    pick({ eventEnd: null, eventStart: null, today: "2027-02-01" }),
    "off 2027"
  );
});

test("editors can pin a season; anything else means automatic", () => {
  const pinned = getSeasonFor(base, "open");
  assert.equal(pinned.season, "open");
  assert.equal(pinned.auto, "off");
  assert.equal(pinned.year, 2027);
  assert.equal(getSeasonFor(base, "auto").season, "off");
  assert.equal(getSeasonFor(base, "nonsense").chosen, "auto");
  assert.equal(getSeasonFor(base, "survey").year, 2026);
  // no link to point at: stay automatic
  assert.equal(
    getSeasonFor({ ...base, surveyLink: "" }, "survey").season,
    "off"
  );
});
