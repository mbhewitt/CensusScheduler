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

test("nested lists, list links and linked pictures survive the editor", () => {
  assert.equal(
    blocksToHtml([
      {
        indent: [0, 1, 0],
        items: ["a", "b", "c"],
        links: [{ href: "https://example.org", kind: "external", text: "Ex" }],
        ordered: false,
        type: "list",
      },
      { alt: "", href: "/training/confirmation/X", src: "/i.png", type: "image" },
    ]),
    "<ul><li><p>a</p><ul><li><p>b</p></li></ul></li><li><p>c</p></li></ul>" +
      '<p><a href="https://example.org">Ex</a></p>' +
      '<p><a href="/training/confirmation/X"><img src="/i.png" alt=""></a></p>'
  );
});

test("audio and video survive the editor as links", () => {
  assert.equal(
    blocksToHtml([
      { src: "/a.mp3", title: "Clip", type: "audio" },
      { poster: "/p.jpg", title: "V", type: "video", url: "https://youtu.be/x" },
    ]),
    '<p><a href="/a.mp3">Clip</a></p><img src="/p.jpg" alt="">' +
      '<p><a href="https://youtu.be/x">Watch video: V</a> (needs internet)</p>'
  );
});
