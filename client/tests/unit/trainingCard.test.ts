import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { cardHtml } from "../../src/lib/trainingCard";

const dir = path.join(__dirname, "../../public/training/courses");

test("marked blocks are grouped in a fixed order", () => {
  const block = (text: string, key?: string) => ({
    key,
    text,
    type: "paragraph",
  });
  const html = cardHtml({
    overview: { blocks: [block("who", "call"), block("not this")] },
    sections: [{ blocks: [block("do", "steps")], lessons: [] }],
  } as never);
  assert.equal(
    html,
    "<h3>Key steps</h3><p>do</p><h3>Who to call</h3><p>who</p>"
  );
});

// the card goes on a shared wall and in pockets
test("no card carries a personal email or a phone number", () => {
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const html = cardHtml(
      JSON.parse(readFileSync(path.join(dir, file), "utf8"))
    );
    assert.doesNotMatch(html, /[\w.]+@(?!burningman\.org)[\w.]+/, file);
    assert.doesNotMatch(html, /\d{3}[-.) ]\s?\d{3}[-. ]\d{4}/, file);
  }
});
