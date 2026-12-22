import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

// #978: what a build ships when course content is kept outside this repository
const client = path.join(__dirname, "../..");
const script = path.join(client, "scripts/place-training.sh");

const box = (files: Record<string, string> = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "place-training-"));
  fs.mkdirSync(path.join(dir, "src/lib"), { recursive: true });
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), body);
  }
  return dir;
};
const place = (dir: string) =>
  spawnSync("sh", [script], { cwd: dir, encoding: "utf8" });
const tree = (dir: string) =>
  Object.fromEntries(
    (fs.readdirSync(dir, { recursive: true }) as string[])
      .filter((f) => fs.statSync(path.join(dir, f)).isFile())
      .sort()
      .map((f) => [f, fs.readFileSync(path.join(dir, f), "utf8")])
  );

const repo = {
  "public/training/README.md": "readme",
  "public/training/courses/old.json": "old",
  "public/training/index.json": "repo index",
  "src/lib/trainingAnswers.json": "repo key",
};
const external = {
  "training-content/.git/config": "not for the web",
  "training-content/courses/new.json": "new",
  "training-content/index.json": "private index",
  "training-content/notes.txt": "not for the web",
  "training-content/trainingAnswers.json": "private key",
};

test("without a content checkout the repository's copy is built as is", () => {
  const dir = box(repo);
  assert.equal(place(dir).status, 0);
  assert.deepEqual(tree(dir), repo);
});

test("a content checkout replaces it; keys never land under public/", () => {
  const dir = box({ ...repo, ...external });
  assert.equal(place(dir).status, 0);
  assert.deepEqual(tree(path.join(dir, "public")), {
    "training/README.md": "readme",
    "training/courses/new.json": "new",
    "training/index.json": "private index",
  });
  assert.equal(tree(dir)["src/lib/trainingAnswers.json"], "private key");
});

test("an unusable checkout stops the build instead of being skipped", () => {
  const broken: Record<string, string>[] = [
    { "training-content/readme.txt": "no index" },
    { "training-content/index.json": "no answer keys" },
    {
      ...external,
      "training-content/assets/x.jpg":
        "version https://git-lfs.github.com/spec/v1\n",
    },
  ];
  for (const files of broken) {
    const dir = box({ ...repo, ...files });
    assert.notEqual(place(dir).status, 0);
    assert.equal(tree(dir)["public/training/index.json"], "repo index");
  }
});

test("with no content at all, the made-up sample course is built", () => {
  const dir = box();
  const sample = path.join(client, "training-sample");
  fs.cpSync(sample, path.join(dir, "training-sample"), { recursive: true });
  assert.equal(place(dir).status, 0);
  const built = tree(path.join(dir, "public/training"));
  assert.ok(!("trainingAnswers.json" in built));
  // the sample is complete: every file it refers to came along
  const text = built["index.json"] + built["courses/sample.json"];
  const refs = text.match(/\/training\/(assets|guides)\/[^"\\]+/g) ?? [];
  assert.ok(refs.length > 0);
  for (const ref of refs) assert.ok(ref.slice("/training/".length) in built, ref);
  assert.ok(
    JSON.parse(tree(dir)["src/lib/trainingAnswers.json"]).sample,
    "sample answer key"
  );
});
