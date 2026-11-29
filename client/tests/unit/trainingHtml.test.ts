import assert from "node:assert/strict";
import { test } from "node:test";

import { blocksToHtml } from "../../src/utils/trainingHtml";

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
