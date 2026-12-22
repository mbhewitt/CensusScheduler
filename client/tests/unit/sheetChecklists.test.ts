import assert from "node:assert/strict";
import { test } from "node:test";

import type { Pool } from "mysql2/promise";

import {
  CHECKLISTS,
  checklistHtml,
  checklistSlug,
  loadChecklists,
} from "../../src/lib/sheetChecklists";

const fakePool = (rows: { slug: string; html: string }[]) =>
  ({ query: async () => [rows] }) as unknown as Pool;

test("published checklist replaces the built-in one, one item per bullet", async () => {
  assert.equal(
    checklistSlug("Pop Up Lab Host"),
    "sheet.checklist.pop-up-lab-host"
  );
  const lists = await loadChecklists(
    fakePool([
      {
        html: "<ul><li><p>Check radios</p></li><li><p>Zero &amp; record counters</p></li></ul>",
        slug: "sheet.checklist.gate-sampling",
      },
    ])
  );
  assert.deepEqual(lists["Gate Sampling"], [
    "Check radios",
    "Zero & record counters",
  ]);
  assert.deepEqual(lists["Data Entry"], CHECKLISTS["Data Entry"]);
});

test("built-in lists round-trip through the editor html", async () => {
  const items = CHECKLISTS["Lab Host"];
  const lists = await loadChecklists(
    fakePool([{ html: checklistHtml(items), slug: checklistSlug("Lab Host") }])
  );
  assert.deepEqual(lists["Lab Host"], items);
});
