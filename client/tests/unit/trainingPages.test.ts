import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { Course } from "@/components/types/training";
import { coursePages, firstOpen, isOpen } from "@/lib/trainingPages";

const course: Course = JSON.parse(
  readFileSync("public/training/courses/random-sampling.json", "utf8")
);

test("a course becomes Hive's pages, in order", () => {
  const pages = coursePages(course);
  assert.equal(pages[0].kind, "overview");
  assert.equal(pages[0].contentSlug, "training.random-sampling.overview");
  assert.equal(pages.filter((p) => p.kind === "lesson").length, 20);
  assert.equal(pages.filter((p) => p.kind === "quiz").length, 4);
  assert.ok(
    pages.some((p) => p.kind === "section" && p.title === "Closing the Shift")
  );
  assert.equal(new Set(pages.map((p) => p.id)).size, pages.length);
  const lesson = pages.find((p) => p.kind === "lesson")!;
  assert.equal(lesson.contentSlug, `training.random-sampling.${lesson.id}`);
});

test("pages open one at a time", () => {
  const pages = coursePages(course);
  const done = new Set<number>();
  assert.equal(firstOpen(pages, done), 0);
  assert.ok(isOpen(pages, done, 0) && !isOpen(pages, done, 1));
  done.add(pages[0].id);
  assert.ok(isOpen(pages, done, 1) && !isOpen(pages, done, 2));
  pages.forEach((p) => done.add(p.id));
  assert.equal(firstOpen(pages, done), -1);
  assert.ok(isOpen(pages, done, pages.length - 1));
});
