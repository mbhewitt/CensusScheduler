import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { canReadCopy, copyClass } from "../../src/lib/content";
import { FACTS } from "../../src/lib/facts";

// slug="a.b", slug: "a.b", slug={`a.${b}`} and slug builders (checklistSlug)
const DECLARED =
  /(?:\bslug(?:="|: "|=\{`)|[Ss]lug(?:Of)? = \([^)]*\) =>\s*`)([a-z][a-z0-9-]*\.[^"`]*)/g;
const SRC = path.join(__dirname, "../../src");

test("every content slug the code declares has a reader class", () => {
  const declared = [
    ...FACTS.map((f) => f.slug),
    ...readdirSync(SRC, { encoding: "utf8", recursive: true })
      .filter((f) => /\.tsx?$/.test(f))
      .flatMap((f) => [
        ...readFileSync(path.join(SRC, f), "utf8").matchAll(DECLARED),
      ])
      .map((m) => m[1]),
  ];
  // the scan found the families, so an empty result cannot pass
  for (const family of [
    "email.",
    "fact.contact.",
    "help.",
    "home.",
    "involved.",
    "photos.",
    "reminders.",
    "sheet.",
    "training.",
  ]) {
    assert.ok(
      declared.some((s) => s.startsWith(family)),
      `${family} not found`
    );
  }
  assert.deepEqual(
    declared.filter((s) => !copyClass(s)),
    []
  );
});

test("each reader gets the copy meant for them; unlisted needs a session", () => {
  const read = (slug: string) =>
    (["anyone", "signed_in", "editor"] as const).map((r) =>
      canReadCopy(slug, r)
    );
  for (const slug of [
    "home.overview",
    "reminders.intro",
    "training.welcome.one",
    "fact.survey.link",
  ]) {
    assert.deepEqual(read(slug), [true, true, true], slug);
  }
  for (const slug of [
    "involved.intro",
    "photos.consent",
    "newthing.one",
    "fact.newthing",
  ]) {
    assert.deepEqual(read(slug), [false, true, true], slug);
  }
  for (const slug of [
    "email.lead-round",
    "email.lead-round.subject",
    "fact.contact.census-manager",
    // help is read through /api/help, which filters by each topic's audience
    "help.account.sign-in.out",
    "sheet.checklist.example",
  ]) {
    assert.deepEqual(read(slug), [false, false, true], slug);
  }
});
