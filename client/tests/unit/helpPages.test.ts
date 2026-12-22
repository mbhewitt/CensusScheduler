// #827: every page has help. A new page.tsx without a help.ts beside it, listed
// in components/help/pages.ts, fails here.
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { findRoute } from "../../src/components/help/findRoute";
import { PAGE_HELP } from "../../src/components/help/pages";
import { checkCopy } from "../../src/lib/styleCheck";

const APP = path.join(__dirname, "../../src/app");

const routes = (dir = APP): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? routes(path.join(dir, entry.name))
      : entry.name === "page.tsx"
        ? [`/${path.relative(APP, dir).split(path.sep).join("/")}`]
        : []
  );

test("every page has a help entry, and every entry a page", () => {
  assert.deepEqual(
    Object.keys(PAGE_HELP).sort(),
    routes().sort(),
    "Add app/<route>/help.ts and list it in components/help/pages.ts"
  );
  for (const route of routes()) {
    assert.ok(
      existsSync(path.join(APP, route, "help.ts")),
      `${route} has no help.ts beside its page`
    );
  }
});

test("titles are unique (they name the editable copy) and help is not empty", () => {
  const list = Object.values(PAGE_HELP);
  const titles = list.map((help) => help.title.toLowerCase());
  assert.equal(new Set(titles).size, titles.length);
  for (const { sections, title } of list) assert.ok(sections.length, title);
});

test("help follows the copy rules (acronyms spelled out on each page)", () => {
  for (const { sections, title } of Object.values(PAGE_HELP)) {
    // as the pop-up reads: its title, then each section
    const text = [
      title,
      ...sections.flatMap(({ heading, intro = "", items }) => [
        heading,
        intro,
        ...items.map(({ name, text }) => `${name}: ${text}`),
      ]),
    ].join("\n");
    assert.deepEqual(checkCopy(text), [], title);
  }
});

test("a dynamic page's help is found, and a fixed page wins over it", () => {
  const list = ["/training/[slug]", "/training/sampling-game"];
  assert.equal(findRoute("/training/gate", list), "/training/[slug]");
  assert.equal(
    findRoute("/training/sampling-game", list),
    "/training/sampling-game"
  );
  assert.equal(findRoute("/nowhere", list), undefined);
});
