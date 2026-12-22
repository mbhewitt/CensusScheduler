import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import {
  canReadCopy,
  copyClass,
  type CopyReader,
  type HelpReadable,
} from "../../src/lib/content";
import { FACTS } from "../../src/lib/facts";

// slug="a.b", slug: "a.b", slug={`a.${b}`} and slug builders (checklistSlug)
const DECLARED =
  /(?:\bslug(?:="|: "|=\{`)|Slug = \([^)]*\) =>\s*`)([a-z][a-z0-9-]*\.[^"`]*)/g;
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
    "help.my-profile.security",
    "newthing.one",
    "fact.newthing",
  ]) {
    assert.deepEqual(read(slug), [false, true, true], slug);
  }
  for (const slug of [
    "email.lead-round",
    "email.lead-round.subject",
    "fact.contact.census-manager",
    "sheet.checklist.example",
  ]) {
    assert.deepEqual(read(slug), [false, false, true], slug);
  }
});

test("help goes by its topic's audience, unregistered help needs a session", () => {
  // stands in for the registry behind lib/helpReader.ts
  const registry =
    (...held: string[]): HelpReadable =>
    (slug) =>
      ({
        "help.public.topic.a": true,
        "help.account.topic.a": held.includes("signed-in"),
        "help.setup.topic.a": held.includes("perm:shift_setup:update"),
      })[slug];
  const read = (slug: string, reader: CopyReader, ...held: string[]) =>
    canReadCopy(slug, reader, registry(...held));

  assert.equal(read("help.public.topic.a", "anyone"), true);
  assert.equal(read("help.account.topic.a", "anyone"), false);
  assert.equal(read("help.account.topic.a", "signed_in", "signed-in"), true);
  assert.equal(read("help.setup.topic.a", "signed_in", "signed-in"), false);
  assert.equal(
    read("help.setup.topic.a", "signed_in", "perm:shift_setup:update"),
    true
  );
  assert.equal(read("help.nobody.topic.a", "anyone"), false);
  assert.equal(read("help.nobody.topic.a", "signed_in"), true);
});
