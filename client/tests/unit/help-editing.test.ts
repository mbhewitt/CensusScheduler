import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { HELP_TAGS } from "../../src/help/audience";
import { TOPICS } from "../../src/help/topics";
import { sanitizeContent, SLUG_RE } from "../../src/lib/content";
import {
  APP_ROUTES,
  brokenLinks,
  helpState,
  pageHref,
  resolvePageHref,
  seenByWords,
  tagWords,
  unlinkBroken,
} from "../../src/lib/help.logic";
import { helpEntries } from "../../src/lib/helpIndex";

const topics = new Set(["shifts.add"]);

test("page links are stored by key, so a renamed route only changes the map", () => {
  assert.equal(pageHref("/shifts"), "#page=shifts");
  assert.equal(pageHref("#profile"), "#profile");
  assert.equal(resolvePageHref("#page=shifts"), "/shifts");
  assert.equal(resolvePageHref("#page=gone"), null);
  assert.equal(resolvePageHref("#page=toString"), null);
});

test("every page key opens a page that exists", () => {
  for (const [key, route] of Object.entries(APP_ROUTES)) {
    const file = path.join(__dirname, "../../src/app", route, "page.tsx");
    assert.ok(existsSync(file), `${key} -> ${route}: no ${file}`);
  }
});

test("dead help and page links are listed for editors, unlinked for readers", () => {
  const html =
    '<p><a href="/help#shifts.add">add</a> <a target="_blank" href="/help#gone">old <strong>one</strong></a> ' +
    '<a href="#page=nope">nowhere</a> <a href="#page=shifts">shifts</a> <a href="/x">raw</a></p>';
  assert.deepEqual(brokenLinks(html, topics), ["/help#gone", "#page=nope"]);
  assert.equal(
    unlinkBroken(html, topics),
    '<p><a href="/help#shifts.add">add</a> old <strong>one</strong> ' +
      'nowhere <a href="#page=shifts">shifts</a> <a href="/x">raw</a></p>'
  );
});

test("sanitising keeps internal links, lists and headings, and drops script", () => {
  const good =
    '<h3>Add</h3><ol><li><p><a href="/help#shifts.add">How</a></p></li></ol><img src="/api/content/images/1" alt="a" />';
  assert.equal(sanitizeContent(good), good);
  assert.equal(
    sanitizeContent(
      '<p onclick="x()">hi<script>x()</script><a href="javascript:x()">a</a><iframe src="//x"></iframe></p>'
    ),
    "<p>hi<a>a</a></p>"
  );
});

test("a release that changes built-in text under a person's edit is flagged", () => {
  assert.equal(helpState("new", null), "builtin");
  assert.equal(helpState("new", { baseHtml: "new" }), "edited");
  assert.equal(helpState("new", { baseHtml: "old" }), "builtin_changed");
  // published before the app kept the built-in text it was written against
  assert.equal(helpState("new", { baseHtml: null }), "not_compared");
});

test("every version of every topic is listed once, with a slug that can be stored", () => {
  const entries = helpEntries();
  const slugs = entries.map((e) => e.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(
    slugs.length,
    TOPICS.reduce((n, t) => n + t.blocks.length, 0)
  );
  for (const slug of slugs) assert.match(slug, SLUG_RE);
  // published edits hang off these ids: they must not drift
  assert.ok(slugs.includes("help.account.sign-in.pink-tablet"));
});

test("who sees a version, in words", () => {
  assert.equal(seenByWords(), "Everyone, signed in or not");
  assert.equal(
    seenByWords("signed-in", "!pink-tablet & admin | perm:x:y"),
    "Only a reader who matches: signed in; and also not on a pink tablet and an admin, or holding the permission x:y"
  );
  // a new audience tag needs words for the editor
  for (const tag of HELP_TAGS) assert.notEqual(tagWords(tag), tag, tag);
});
