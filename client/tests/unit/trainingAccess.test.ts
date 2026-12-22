import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { isGatedTrainingSlug, isOpenTrainingPath } from "@/lib/trainingAccess";

// #992: signed out off-playa, the Welcome course and the files it names are
// open; nothing else under /training is.
const dir = path.join(__dirname, "../../public/training/courses");
const load = (file: string) =>
  JSON.parse(readFileSync(path.join(dir, file), "utf8"));
const welcome = load("welcome.json");

// read the document value by value, independently of how the app lists them
const files = (node: unknown): string[] => {
  if (typeof node === "string") {
    return /^\/training\/(assets|guides)\//.test(node) ? [node] : [];
  }
  return node && typeof node === "object"
    ? Object.values(node).flatMap(files)
    : [];
};

test("every file the Welcome course names is open", () => {
  const named = files(welcome);
  assert.ok(named.length > 0);
  for (const f of named) assert.ok(isOpenTrainingPath(f, welcome), f);
});

test("a file only another course names is not open", () => {
  const mine = new Set(files(welcome));
  const others = readdirSync(dir)
    .filter((f) => f !== "welcome.json")
    .flatMap((f) => files(load(f)))
    .filter((f) => !mine.has(f));
  assert.ok(others.length > 0);
  for (const f of others) assert.ok(!isOpenTrainingPath(f, welcome), f);
});

test("only Welcome's page, course file and edits are open", () => {
  assert.ok(isOpenTrainingPath("/training", welcome));
  assert.ok(isOpenTrainingPath("/training/welcome", welcome));
  assert.ok(isOpenTrainingPath("/training/welcome/12", welcome));
  assert.ok(isOpenTrainingPath("/training/courses/welcome.json", welcome));
  for (const p of [
    "/training/basics",
    "/training/sampling-game",
    "/training/courses/basics.json",
    "/training/courses/welcome.json.bak",
    "/training/welcome.rsc",
    "/training/welcome/../basics",
    "/training/basics/12",
    "/training/README.md",
  ]) {
    assert.ok(!isOpenTrainingPath(p, welcome), p);
  }
  assert.ok(isGatedTrainingSlug("training.basics.overview"));
  assert.ok(!isGatedTrainingSlug("training.welcome.overview"));
  assert.ok(!isGatedTrainingSlug("home.intro"));
});
