import { readFileSync } from "node:fs";
import path from "node:path";

import { getPool } from "./db";

// The repository holds no real course content (#978). A spec that needs a
// course loads the made-up one into the store under the slug it needs.
const SAMPLE = path.join(__dirname, "../../training-sample");
const read = (rel: string) => readFileSync(path.join(SAMPLE, rel), "utf8");

type Quiz = {
  id: number;
  title: string;
  questions: { id: number; choices: { id: number }[] }[];
};

// the sample course as `slug`, with `quizzes` quizzes (0 = none); each extra
// one is the first with new ids
export const sampleCourse = (slug: string, quizzes = 1) => {
  const course = { ...JSON.parse(read("courses/sample.json")), slug };
  const key: Record<string, number> = JSON.parse(
    read("trainingAnswers.json")
  ).sample;
  const [quiz]: Quiz[] = course.ungroupedQuizzes;
  if (!quizzes) course.ungroupedQuizzes = [];
  for (let n = 1; n < quizzes; n++) {
    const shift = n * 1000;
    course.ungroupedQuizzes.push({
      ...quiz,
      id: quiz.id + shift,
      questions: quiz.questions.map((q) => {
        key[q.id + shift] = key[q.id] + shift;
        return {
          ...q,
          choices: q.choices.map((c) => ({ ...c, id: c.id + shift })),
          id: q.id + shift,
        };
      }),
      title: `${quiz.title} ${n + 1}`,
    });
  }
  return { course, key };
};

export const clearCourses = async () => {
  await getPool().execute("DELETE FROM op_training_docs");
  await getPool().execute("DELETE FROM op_training_keys");
};

// one course at a time: the answer key file is replaced, not merged
export const loadCourse = async (slug: string, quizzes = 1) => {
  const { course, key } = sampleCourse(slug, quizzes);
  await clearCourses();
  await getPool().execute(
    "INSERT INTO op_training_docs (path, body) VALUES (?, ?)",
    [`courses/${slug}.json`, JSON.stringify(course)]
  );
  await getPool().execute(
    "INSERT INTO op_training_keys (path, body) VALUES ('trainingAnswers.json', ?)",
    [JSON.stringify({ [slug]: key })]
  );
  return { course, key };
};
