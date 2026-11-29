import assert from "node:assert/strict";
import { test } from "node:test";

import { htmlDiff } from "../../src/utils/htmlDiff";

test("marks changed words in place, keeps the new markup", () => {
  assert.equal(htmlDiff("<p>a b c</p>", "<p>a b c</p>"), "<p>a b c</p>");
  assert.equal(
    htmlDiff("<p>Shifts open in June.</p>", "<p>Shifts open in May.</p>"),
    "<p>Shifts open in <del>June.</del><ins>May.</ins></p>"
  );
  assert.equal(
    htmlDiff("<p>one</p>", "<p>one</p><p>two</p>"),
    "<p>one</p><p><ins>two</ins></p>"
  );
  // formatting-only changes show the new formatting, unmarked
  assert.equal(
    htmlDiff("<p>one <strong>bold</strong></p>", "<p>one bold</p>"),
    "<p>one bold</p>"
  );
  assert.equal(htmlDiff("", "<p>new</p>"), "<p><ins>new</ins></p>");
});

test("a changed phrase is one mark", () => {
  assert.equal(
    htmlDiff("<p>a b c d</p>", "<p>a x y d</p>"),
    "<p>a <del>b c </del><ins>x y </ins>d</p>"
  );
});
