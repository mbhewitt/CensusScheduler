import assert from "node:assert/strict";
import { test } from "node:test";

import { reportLinks } from "../../src/lib/facts";

const hrefs = (saved: Record<string, string>) =>
  reportLinks(saved).map((l) => l.href);

// #327 / #139: the e2e build is on playa, where these links never show, so
// the rule is checked here.
test("Reports page links come from the shared facts", () => {
  assert.deepEqual(hrefs({}), [
    "https://brc-census.github.io/reports/",
    "https://hemispheres.shinyapps.io/CensusApp/",
  ]);
  assert.deepEqual(
    hrefs({
      "fact.reports.archive.link": "<p>https://example.test/archive</p>",
      "fact.reports.explorer.link": "<p></p>",
    }),
    ["https://example.test/archive"]
  );
  // only web addresses become links
  assert.deepEqual(
    hrefs({
      "fact.reports.archive.link": "<p>javascript:alert(1)</p>",
      "fact.reports.explorer.link": "<p>ask a lead</p>",
    }),
    []
  );
});
