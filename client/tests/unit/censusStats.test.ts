import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { CENSUS_STATS, statStatus } from "../../src/lib/censusStats";

const PUBLIC = new URL("../../public", import.meta.url).pathname;
const text = (path: string) =>
  readFileSync(PUBLIC + path, "utf8")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ");

test("every badge stat is quoted exactly from its cited report (#968)", () => {
  for (const stat of CENSUS_STATS) {
    assert.ok(text(stat.href).includes(stat.quote), stat.id);
    // the year it is labelled with is the report's
    assert.ok(stat.report.includes(String(stat.year)), stat.id);
    assert.ok(statStatus(stat).length <= 128, `${stat.id} is too long`);
  }
  assert.equal(
    new Set(CENSUS_STATS.map((s) => s.id)).size,
    CENSUS_STATS.length
  );
});
