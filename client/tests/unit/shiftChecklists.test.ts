import { strict as assert } from "node:assert";
import { test } from "node:test";

import {
  checklistKey,
  parseChecklist,
  sectionsHtml,
  SHIFT_CHECKLISTS,
} from "../../src/lib/shiftChecklists";

test("#745: built-in checklists survive the editor round trip", () => {
  for (const [key, { sections }] of Object.entries(SHIFT_CHECKLISTS))
    assert.deepEqual(parseChecklist(sectionsHtml(sections)), sections, key);
});

test("#745: headings are phases, bullets and loose lines are steps", () => {
  assert.deepEqual(
    parseChecklist(
      "<ul><li><p>Early &amp; easy</p></li></ul><h2>Later</h2><p>Loose line</p><h3>Empty</h3>"
    ),
    [
      { items: ["Early & easy"], title: "" },
      { items: ["Loose line"], title: "Later" },
    ]
  );
  assert.deepEqual(parseChecklist("<p></p>"), []);
});

test("#745: a category name keys its list", () => {
  assert.equal(checklistKey("Pop Up Lab Host"), "pop-up-lab-host");
  assert.ok(SHIFT_CHECKLISTS[checklistKey("Gate Sampling")]);
});
