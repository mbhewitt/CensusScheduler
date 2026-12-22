import { strict as assert } from "node:assert";
import { test } from "node:test";

import { nextYearDate } from "../../src/lib/contentCalendar.logic";

test("copy to next year keeps the weekday and the time", () => {
  assert.equal(nextYearDate("2027-01-15"), "2028-01-14"); // Fri → Fri
  assert.equal(nextYearDate("2027-07-01 09:00"), "2028-06-29 09:00");
  assert.equal(nextYearDate(null), null);
});
