import { strict as assert } from "node:assert";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { HELP_TAGS, matches, tagsIn } from "../../src/help/audience";
import { fromCopy, toCopy } from "../../src/help/copy";
import { helpHtml, linksIn } from "../../src/help/markdown";
import {
  screenMatches,
  selectTopics,
  topicsForPath,
} from "../../src/help/select";
import { TOPICS } from "../../src/help/topics";
import { SLUG_RE } from "../../src/lib/content";
import { PERMISSIONS } from "../../src/lib/permissions.logic";

// #440 / #827: help is part of every change. A new page or dialog key without
// help, or a link to something that is not there, fails here.

// Pages and windows still waiting for their words. Both are empty: keep them
// so, or list one here on purpose.
const NOT_YET: string[] = [];
const NOT_YET_DIALOGS: string[] = [];

const SRC = new URL("../../src/", import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const files = walk(SRC).filter((f) => /\.tsx?$/.test(f));
const ROUTES = files
  .filter((f) => f.endsWith("/page.tsx"))
  .map((f) => f.slice(join(SRC, "app").length, -"/page.tsx".length) || "/")
  .sort();
// the pages-router screens (redirects): linkable, with no help of their own
const REDIRECTS = files
  .filter((f) => f.startsWith(join(SRC, "pages/")) && f.endsWith(".tsx"))
  .map((f) => f.slice(join(SRC, "pages").length, -".tsx".length));
const checklist: { screen: string; topics: string[] }[] = JSON.parse(
  readFileSync(
    new URL("../../../docs/help/inventory.json", import.meta.url),
    "utf8"
  )
);
const blocks = TOPICS.flatMap((t) => t.blocks.map((b) => ({ b, t })));
const screens = TOPICS.flatMap((t) => t.screens);

test("every page has help", () => {
  const missing = ROUTES.filter((r) => !topicsForPath(TOPICS, r).length);
  assert.deepEqual(missing, NOT_YET);
});

test("every window has a ?", () => {
  // the dialog shell, the "?" itself and the header's pop-ups are the plumbing
  const plumbing =
    /(general\/DialogContainer|help\/HelpButton|layout\/Header)\.tsx$/;
  const missing = files
    .filter((f) => !plumbing.test(f))
    .filter((f) => {
      const src = readFileSync(f, "utf8");
      return (
        /<Dialog(Container)?\s/.test(src) && !/\b(help|dialog)="/.test(src)
      );
    })
    .map((f) => f.slice(SRC.length))
    .sort();
  assert.deepEqual(missing, [...NOT_YET_DIALOGS].sort());
});

test("the checklist names topics that exist", () => {
  const ids = new Set(TOPICS.map((t) => t.id));
  assert.deepEqual(
    checklist.flatMap((r) =>
      r.topics.filter((id) => !ids.has(id)).map((id) => `${r.screen}: ${id}`)
    ),
    []
  );
});

test("the help survives a trip through the editable markdown", () => {
  const { problems, topics } = fromCopy(
    toCopy(TOPICS),
    Object.keys(PERMISSIONS)
  );
  assert.deepEqual(problems, []);
  const plain = (list: typeof TOPICS) =>
    list.map((t) => ({
      blocks: t.blocks.map((b) => [b.id, b.when, b.md.trim()]),
      id: t.id,
      related: t.related ?? [],
      screens: t.screens,
      task: t.task,
      title: t.title,
      who: t.who,
    }));
  assert.deepEqual(plain(topics), plain(TOPICS));
});

test("every screen a topic names exists", () => {
  // keys given to <DialogContainer help="…"> or <HelpButton dialog="…">; the
  // two header pop-ups pass theirs as a variable
  const keys = new Set(["profile", "settings"]);
  for (const f of files) {
    for (const [, key] of readFileSync(f, "utf8").matchAll(
      /\b(?:help|dialog)="([a-z0-9-]+)"/g
    )) {
      keys.add(key);
    }
  }
  const named = new Set(
    screens.filter((s) => s.startsWith("dialog:")).map((s) => s.slice(7))
  );
  assert.deepEqual(
    [...keys].filter((k) => !named.has(k)),
    [],
    "dialog keys with no topic"
  );
  assert.deepEqual(
    [...named].filter((k) => !keys.has(k)),
    [],
    "topics for dialog keys nothing uses"
  );
  // menus, panels and states are rows of the checklist, not pages
  const rows = new Set(checklist.map((r) => r.screen));
  assert.deepEqual(
    screens.filter((s) =>
      /^(menu|panel|state): /.test(s)
        ? !rows.has(s)
        : !s.startsWith("dialog:") && !ROUTES.includes(s)
    ),
    [],
    "topics for pages that do not exist"
  );
});

test("ids are unique and make valid stored-edit slugs", () => {
  const ids = TOPICS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  const slugs = blocks.map(({ b, t }) => `help.${t.id}.${b.id}`);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const slug of slugs) assert.match(slug, SLUG_RE);
});

test("audience rules only use known tags", () => {
  const known = new Set<string>([
    ...HELP_TAGS,
    ...Object.keys(PERMISSIONS).map((p) => `perm:${p}`),
  ]);
  const used = [
    ...TOPICS.map((t) => t.who),
    ...blocks.map(({ b }) => b.when),
  ].flatMap((expr) => (expr ? tagsIn(expr) : []));
  assert.deepEqual(
    used.filter((tag) => !known.has(tag)),
    []
  );
});

test("every link goes somewhere", () => {
  const ids = new Set(TOPICS.map((t) => t.id));
  for (const { b, t } of blocks) {
    for (const href of linksIn(b.md)) {
      const where = `${t.id}.${b.id} → ${href}`;
      if (href.startsWith("help:")) assert.ok(ids.has(href.slice(5)), where);
      else if (href.startsWith("#")) {
        assert.ok(["#profile", "#settings"].includes(href), where);
      } else if (!/^(https?|mailto):/.test(href)) {
        const path = href.split(/[?#]/)[0];
        assert.ok(
          [...ROUTES, ...REDIRECTS].some((r) => screenMatches(r, path)),
          where
        );
      }
    }
  }
  for (const t of TOPICS) {
    for (const id of t.related ?? []) assert.ok(ids.has(id), `${t.id} ${id}`);
  }
});

test("a link never leads a reader to help they cannot open", () => {
  const readers = [
    [],
    ["signed-in"],
    ["signed-in", "on-playa", "pink-tablet"],
  ].map((tags) => new Set(tags));
  for (const facts of readers) {
    const mine = selectTopics(TOPICS, facts, {});
    const can = new Set(
      TOPICS.filter((t) => matches(t.who, facts, true)).map((t) => t.id)
    );
    for (const t of mine) {
      for (const b of t.blocks) {
        for (const href of linksIn(b.md)) {
          if (!href.startsWith("help:")) continue;
          assert.ok(
            can.has(href.slice(5)),
            `${[...facts].join("+") || "signed out"}: ${t.id}.${b.id} → ${href}`
          );
        }
      }
    }
  }
});

test("restricted text stays out", () => {
  const signedOut = selectTopics(TOPICS, new Set(), {});
  assert.ok(signedOut.length);
  for (const t of signedOut) {
    assert.ok(matches(t.who, new Set(), true), t.id);
    for (const b of t.blocks) {
      assert.doesNotMatch(b.when ?? "", /^(admin|signed-in|perm:)/, t.id);
    }
  }
  assert.ok(!signedOut.some((t) => t.id === "shifts.review"));
});

test("audience: and, or, not", () => {
  const facts = new Set(["signed-in", "on-playa"]);
  assert.equal(matches("admin | signed-in & on-playa", facts), true);
  assert.equal(matches("signed-in & !on-playa", facts), false);
  // /help shows every device's version, but never grants a permission
  assert.equal(matches("pink-tablet", new Set(), true), true);
  assert.equal(matches("!on-playa", facts, true), true);
  assert.equal(matches("admin", new Set(), true), false);
});

test("the small markdown escapes what it is given", () => {
  assert.equal(
    helpHtml('a <b> "c"\n\n- **x** [y](help:z.w)'),
    '<p>a &lt;b&gt; &quot;c&quot;</p><ul><li><strong>x</strong> <a href="/help#z.w">y</a></li></ul>'
  );
  assert.equal(
    helpHtml("### H\n1. one\n2. two\n> careful"),
    "<h3>H</h3><ol><li>one</li><li>two</li></ol><blockquote>careful</blockquote>"
  );
});

test("built-in help never reaches the browser bundle", () => {
  const leaks = files.filter((f) => {
    const src = readFileSync(f, "utf8");
    return (
      /^"use client";/m.test(src) &&
      /from "@\/help\/(topics|server|select)/.test(src)
    );
  });
  assert.deepEqual(leaks, []);
});
