import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import {
  blocksToHtml,
  SCENARIO_TEMPLATE,
  scenarioFromRows,
} from "../../src/utils/trainingHtml";

test("training blocks become editor html, text escaped", () => {
  assert.equal(
    blocksToHtml([
      { level: 4, text: "What to Wear", type: "heading" },
      {
        links: [{ href: "/training/a.pdf", kind: "asset", text: "Guide" }],
        text: "Badges <required> & water",
        type: "paragraph",
      },
      { items: ["one"], ordered: true, type: "list" },
      { rows: [["a", "b"]], type: "table" },
    ]),
    '<h4>What to Wear</h4><p>Badges &lt;required> &amp; water</p><p><a href="/training/a.pdf">Guide</a></p>' +
      "<ol><li><p>one</p></li></ol><table><tbody><tr><td><p>a</p></td><td><p>b</p></td></tr></tbody></table>"
  );
});


test("a scenario survives the editor's table form", () => {
  const table = blocksToHtml([{ type: "scenario", ...SCENARIO_TEMPLATE }]);
  const rows = [...table.matchAll(/<tr>(.*?)<\/tr>/g)].map((tr) =>
    [...tr[1].matchAll(/<p>(.*?)<\/p>/g)].map((p) => p[1])
  );
  assert.deepEqual(scenarioFromRows(rows), SCENARIO_TEMPLATE);
  // incomplete or ambiguous: it stays a table
  assert.equal(scenarioFromRows(rows.slice(0, -1)), null);
  assert.equal(scenarioFromRows([rows[0], rows[2], rows[3]]), null);
  assert.equal(scenarioFromRows([["a", "b"]]), null);
});

test("every shipped scenario is complete", () => {
  let count = 0;
  for (const slug of [
    "basics",
    "data-entry",
    "databeast",
    "outreach",
    "random-sampling",
    "welcome",
  ]) {
    const raw = readFileSync(`public/training/courses/${slug}.json`, "utf8");
    JSON.parse(raw, (_, b) => {
      if (b?.type !== "scenario") return b;
      count += 1;
      assert.ok(b.choices.length >= 2 && b.choices.length <= 4, slug);
      assert.equal(b.choices.filter((c: { best?: boolean }) => c.best).length, 1);
      assert.ok(b.situation && b.why, slug);
      return b;
    });
  }
  assert.ok(count >= 5);
});
