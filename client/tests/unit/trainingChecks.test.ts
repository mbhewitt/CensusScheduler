import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { Course } from "@/components/types/training";
import {
  courseChecks,
  dueAgain,
  MAX_CHECKS_PER_PAGE,
} from "@/lib/trainingChecks";
import { coursePages } from "@/lib/trainingPages";
import { checkQuestion, courseQuizzes } from "@/lib/trainingQuiz";

const SLUGS = JSON.parse(
  readFileSync("public/training/index.json", "utf8")
).courses.map((c: { slug: string }) => c.slug);
const load = (slug: string): Course =>
  JSON.parse(readFileSync(`public/training/courses/${slug}.json`, "utf8"));

test("every course's questions have an answer and a sound placement", () => {
  for (const slug of SLUGS) {
    const course = load(slug);
    const reading = coursePages(course).filter((p) => p.kind !== "quiz");
    const questions = courseQuizzes(course).flatMap((q) => q.questions);
    for (const q of questions) {
      const answer = checkQuestion(slug, q, -1).answer;
      assert.ok(
        q.choices.some((c) => c.id === answer),
        `${slug} question ${q.id} has no answer`
      );
      if (q.after !== undefined)
        assert.ok(
          reading.some((p) => p.id === q.after),
          `${slug} question ${q.id} is placed after a page that isn't there`
        );
    }
    const perPage = new Map<number, number>();
    for (const c of courseChecks(course)) {
      perPage.set(c.after, (perPage.get(c.after) ?? 0) + 1);
      assert.deepEqual(Object.keys(c).sort(), [
        "after",
        "choices",
        "id",
        "image",
        "text",
      ]);
    }
    for (const n of perPage.values()) assert.ok(n <= MAX_CHECKS_PER_PAGE);
  }
});

test("a question without a place follows its section's last page", () => {
  const q = (id: number, after?: number) => ({
    after,
    choices: [{ id: id * 10, text: "a" }],
    id,
    image: null,
    text: "?",
  });
  const node = (id: number) => ({ audio: [], blocks: [], id, title: `${id}` });
  const course = {
    overview: null,
    sections: [
      {
        ...node(1),
        lessons: [node(2), node(3)],
        quizzes: [
          { ...node(4), questions: [q(100), q(101, 2), q(102), q(103), q(104)] },
        ],
      },
    ],
    slug: "x",
  } as unknown as Course;
  assert.deepEqual(
    courseChecks(course).map((c) => [c.id, c.after]),
    [
      [101, 2],
      [100, 3],
      [102, 3],
      [103, 3], // 104 doesn't fit: the quiz still asks it
    ]
  );
  assert.deepEqual(courseChecks({ ...course, sections: [] }), []);
});

test("a miss comes back a page later, and everything on the last page", () => {
  const missed = [
    { at: 2, id: 1 },
    { at: 3, id: 2 },
    { at: 0, id: 3 },
    { at: 1, id: 4 },
  ];
  const none = new Set<number>();
  assert.deepEqual(dueAgain([missed[0]], 3, 9, none), []);
  assert.deepEqual(dueAgain([missed[0]], 4, 9, none), [1]);
  assert.deepEqual(dueAgain(missed, 5, 9, none), [1, 2]);
  assert.deepEqual(dueAgain(missed, 9, 9, none), [1, 2, 3, 4]);
  assert.deepEqual(dueAgain(missed, 9, 9, new Set([1, 3])), [2, 4]);
});
