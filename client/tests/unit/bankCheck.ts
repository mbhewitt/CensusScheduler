import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

// Checks a course's question bank (#956): the course JSON, the server-only
// answer key and the server-only explanations (trainingWhy.json) must agree.

const root = path.join(__dirname, "../..");
const raw = (file: string) => readFileSync(path.join(root, file), "utf8");
const read = (file: string) => JSON.parse(raw(file));
const plain = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&nbsp;|\s+/g, " ").trim();

type Choice = { id: number; text: string };
type Node = {
  id: number;
  title: string;
  lessons?: Node[];
  optional?: boolean;
  questions?: {
    id: number;
    text: string;
    after?: string;
    choices: Choice[];
  }[];
  quizzes?: Node[];
};

export const slugs: string[] = read("public/training/index.json").courses.map(
  (c: { slug: string }) => c.slug
);

export const checkBank = (slug: string, { explained = false } = {}) => {
  const file = `public/training/courses/${slug}.json`;
  const course = read(file);
  const sections: Node[] = course.sections;
  const lessons = [
    ...sections.flatMap((s) => s.lessons ?? []),
    ...(course.ungroupedLessons ?? []),
  ];
  const quizzes: Node[] = [
    ...sections.flatMap((s) => s.quizzes ?? []),
    ...(course.ungroupedQuizzes ?? []),
  ];
  const questions = quizzes.flatMap((q) => q.questions ?? []);

  const counts = {
    lessons: lessons.length,
    questions: questions.length,
    quizzes: quizzes.length,
    sections: sections.length,
  };
  const listed = read("public/training/index.json").courses.find(
    (c: { slug: string }) => c.slug === slug
  );
  assert.deepEqual(course.counts, counts, "course counts");
  assert.deepEqual(listed.counts, counts, "index.json counts");

  const nodeIds = [...sections, ...lessons, ...quizzes].map((n) => n.id);
  assert.equal(new Set(nodeIds).size, nodeIds.length, "node ids repeat");
  const ids = questions.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, "question ids repeat");

  const key = read("src/lib/trainingAnswers.json")[slug] ?? {};
  assert.deepEqual(
    Object.keys(key).map(Number).sort(),
    [...ids].sort(),
    "answer key and questions differ"
  );
  for (const q of questions) {
    // only the questions: a practice scenario may carry its own answers
    assert.doesNotMatch(
      JSON.stringify(q),
      /"(correct|why)"/,
      `${q.id}: answer in public JSON`
    );
    assert.ok(q.choices.length >= 2, `${q.id}: fewer than two choices`);
    for (const field of ["id", "text"] as const) {
      const all = q.choices.map((c) => c[field]);
      assert.equal(new Set(all).size, all.length, `${q.id}: ${field} repeats`);
    }
    assert.equal(
      q.choices.filter((c) => c.id === key[q.id]).length,
      1,
      `${q.id}: needs exactly one correct choice`
    );
  }

  if (!explained) return;
  assert.ok(questions.length > 0, "no questions");
  const why: Record<string, string> =
    read("src/lib/trainingWhy.json")[slug] ?? {};
  assert.deepEqual(
    Object.keys(why).map(Number).sort(),
    [...ids].sort(),
    "explanations and questions differ"
  );
  const pages = [
    ...(course.overview ? [course.overview] : []),
    ...sections,
    ...lessons,
  ] as Node[];
  const titles = new Set(pages.map((n) => plain(n.title)));
  const cited = new Set<string>();
  for (const [id, note] of Object.entries(why)) {
    const section = note.match(/\(Section: (.+)\)$/)?.[1] ?? "";
    assert.ok(titles.has(section), `${id}: cites no section of this course`);
    cited.add(section);
  }
  // every section that teaches something is asked about
  for (const s of sections.filter((s) => s.lessons?.length)) {
    assert.ok(
      [s, ...(s.lessons ?? [])].some((n) => cited.has(plain(n.title))),
      `no question on "${s.title}"`
    );
  }
  const pageIds = new Set(pages.map((n) => String(n.id)));
  for (const q of questions)
    if (q.after) assert.ok(pageIds.has(q.after), `${q.id}: bad "after" page`);
};
