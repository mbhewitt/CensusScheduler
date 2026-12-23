import assert from "node:assert/strict";
import { test } from "node:test";

import { buildIcsFeed } from "../../src/components/api/assignmentNotify";

test("calendar feed: overnight, canceled and off-playa shifts", () => {
  const shift = {
    canceled: 0,
    end_time: "2026-09-02 02:00",
    off_playa: 0,
    position: "Sampler",
    shift_name: "Night sampling",
    start_time: "2026-09-01 20:00",
    time_position_id: 1,
  };
  const ics = buildIcsFeed(9000001, [
    shift,
    { ...shift, canceled: 1, off_playa: 1, time_position_id: 2 },
  ] as unknown as Parameters<typeof buildIcsFeed>[1]);
  assert.equal(ics.match(/BEGIN:VCALENDAR/g)?.length, 1);
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
  // ends the next day, not before it starts
  assert.match(ics, /DTSTART;TZID=America\/Los_Angeles:20260901T200000/);
  assert.match(ics, /DTEND;TZID=America\/Los_Angeles:20260902T020000/);
  assert.match(ics, /STATUS:CANCELLED/);
  assert.equal(ics.match(/LOCATION:/g)?.length, 1);
});
