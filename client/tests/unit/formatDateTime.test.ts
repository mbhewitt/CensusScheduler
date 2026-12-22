import assert from "node:assert/strict";
import { test } from "node:test";

import {
  formatDate,
  formatDateDay,
  formatDateName,
  formatDateYear,
} from "../../src/utils/formatDateTime";

// #983: screens must never print the words "Invalid Date"
test("a missing or unreadable date prints nothing", () => {
  const bad = [null, undefined, "", "09:00", "2026-08-15 null"] as string[];
  for (const date of bad) {
    for (const format of [formatDate, formatDateDay, formatDateYear]) {
      assert.equal(format(date), "", `${format.name}(${date})`);
    }
    assert.equal(formatDateName(date), "");
    assert.equal(formatDateName(date, "Monday"), "Monday");
  }
  assert.equal(formatDateName("2026-08-15", "Monday"), "Aug 15 - Monday");
});
