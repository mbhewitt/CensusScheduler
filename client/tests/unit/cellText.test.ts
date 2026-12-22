import { strict as assert } from "node:assert";
import { test } from "node:test";

import { createElement } from "react";

import { cellText } from "../../src/utils/cellText";

// #481: the Type cell of the shift list is a chip, sometimes with a note
test("a chip cell exports as its label and note, not [object Object]", () => {
  const chip = createElement("div", { label: "Gate Sampling" });
  assert.equal(cellText(chip), "Gate Sampling");
  assert.equal(
    cellText(
      createElement("div", null, [
        createElement("div", { key: 1, label: "Gate Sampling" }),
        createElement("span", { key: 2 }, "Opens ", "2026-08-01 09:00"),
      ])
    ),
    "Gate Sampling Opens 2026-08-01 09:00"
  );
  assert.equal(cellText("3 / 5"), "3 / 5");
  assert.equal(cellText(null), "");
});
