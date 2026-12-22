import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { coursePages, minutesLeft, pageMinutes } from "@/lib/trainingPages";

test("time left is words and questions, not addresses", () => {
  const words = Array(400).fill("word").join(" ");
  assert.equal(
    pageMinutes([{ links: [], text: words, type: "paragraph" }]),
    2
  );
  assert.equal(
    pageMinutes([{ alt: "", src: "/training/a b c.png", type: "image" }]),
    0
  );
  assert.equal(pageMinutes([], 4), 2);
  const pages = [
    { id: 1, minutes: 0.2, title: "a" },
    { id: 2, minutes: 2.4, title: "b" },
  ];
  assert.equal(minutesLeft(pages, new Set()), " · about 3 min left");
  assert.equal(minutesLeft(pages, new Set([2])), " · about 1 min left");
  assert.equal(minutesLeft(pages, new Set([1, 2])), null);
});

test("every course comes to a believable length", () => {
  for (const slug of ["basics", "outreach", "random-sampling", "welcome"]) {
    const course = JSON.parse(
      readFileSync(`public/training/courses/${slug}.json`, "utf8")
    );
    const total = coursePages(course).reduce((sum, p) => sum + p.minutes, 0);
    assert.ok(total > 3 && total < 90, `${slug}: ${total} minutes`);
  }
});

test("a practice quiz is not time left", () => {
  const pages = [
    { id: 1, minutes: 2 },
    { id: 2, minutes: 5, optional: true },
  ];
  assert.equal(minutesLeft(pages, new Set()), " · about 2 min left");
  assert.equal(minutesLeft(pages, new Set([1])), null);
});
