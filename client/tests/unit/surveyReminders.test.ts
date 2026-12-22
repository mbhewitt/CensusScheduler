import assert from "node:assert/strict";
import { test } from "node:test";

import {
  pickReminders,
  qrReminder,
  reminderIcs,
  remindersFor,
} from "../../src/lib/surveyReminders";

test("survey reminders count from the Man burn, in Pacific time", () => {
  const all = remindersFor("2027-09-04", new Date("2027-01-01T00:00:00Z"));
  assert.deepEqual(
    all.map((r) => r.local),
    [
      "2027-09-04 22:00",
      "2027-09-06 14:00",
      "2027-09-07 12:00",
      "2027-09-10 16:00",
      "2027-09-12 15:00",
      "2027-10-05 12:00",
    ]
  );
  assert.equal(pickReminders(all, "recommended").length, 3);
  assert.equal(pickReminders(all, "labor-day").length, 1);
  assert.equal(pickReminders(all, "no-such").length, 0);
  assert.equal(qrReminder(all).key, "sunday-decompression");

  const ics = reminderIcs(all, "2027", "https://example.test/s");
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 6);
  // 10 PM Pacific on the Saturday is 05:00 UTC on Sunday
  assert.match(ics, /DTSTART:20270905T050000Z/);
});

test("reminders already past are not offered", () => {
  const late = remindersFor("2027-09-04", new Date("2027-09-20T00:00:00Z"));
  assert.deepEqual(
    late.map((r) => r.key),
    ["final-nudge"]
  );
  assert.equal(qrReminder(late).key, "final-nudge");
  assert.equal(
    remindersFor("2027-09-04", new Date("2027-11-01T00:00:00Z")).length,
    0
  );
});
