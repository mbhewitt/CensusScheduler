import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";

// the real courses are loaded from outside the repository (#978)
const dir = path.join(__dirname, "../../training-sample");

test("every picture and file the sample course names is in the repo", () => {
  const files = [
    "index.json",
    ...readdirSync(path.join(dir, "courses")).map((f) => `courses/${f}`),
  ];
  for (const file of files) {
    const text = readFileSync(path.join(dir, file), "utf8");
    for (const [url] of text.matchAll(/\/training\/(assets|guides)\/[^"]+/g))
      assert.ok(
        existsSync(path.join(dir, url.replace("/training/", ""))),
        `${file}: ${url}`
      );
  }
});
