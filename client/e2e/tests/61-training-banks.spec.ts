import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { TRAINING_CODE_TO_SLUG } from "../../src/lib/training";
import { makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #956: every course's question bank loads and grades with exactly one right
// answer per question; practice quizzes don't hold up "Record my completion".
const root = path.join(__dirname, "../..");
const read = (file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));

type Quiz = {
  id: number;
  title: string;
  optional?: boolean;
  questions: { id: number; choices: { id: number }[] }[];
};
const quizzesOf = (course: {
  sections: { quizzes: Quiz[] }[];
  ungroupedQuizzes?: Quiz[];
}) => [
  ...course.sections.flatMap((s) => s.quizzes),
  ...(course.ungroupedQuizzes ?? []),
];

const learner = makeTestVolunteer({
  shiftboardId: 9_000_956,
  playaName: "E2E Bank Learner",
  worldName: "Bank Learner",
  email: "e2e-bank@test.local",
  passcode: "9560",
});
const FIRST_ROLE = 2_000_956;
const codes = Object.entries(TRAINING_CODE_TO_SLUG);

test.describe.serial("Training question banks (#956)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(learner);
    for (const [i, [code]] of codes.entries()) {
      await getPool().execute(
        `INSERT IGNORE INTO op_roles (role_id, role, display, create_role, delete_role, role_src)
         VALUES (?, ?, 0, 1, 0, 'tablet')`,
        [FIRST_ROLE + i, `E2EBank${code}`]
      );
      await getPool().execute(
        `INSERT IGNORE INTO op_trainings (training_name, role_id, code, url, create_training)
         VALUES (?, ?, ?, '', 1)`,
        [`E2E Bank ${code}`, FIRST_ROLE + i, code]
      );
    }
  });
  test.afterAll(async () => {
    const range = [FIRST_ROLE, FIRST_ROLE + codes.length - 1];
    await getPool().execute(
      "DELETE FROM op_trainings WHERE role_id BETWEEN ? AND ?",
      range
    );
    await getPool().execute(
      "DELETE FROM op_roles WHERE role_id BETWEEN ? AND ?",
      range
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("every bank loads and each question has one right answer", async ({
    request,
  }) => {
    for (const { slug } of read("public/training/index.json").courses) {
      const res = await request.get(`/training/courses/${slug}.json`);
      expect(res.status(), slug).toBe(200);
      for (const quiz of quizzesOf(await res.json())) {
        const right = new Map(quiz.questions.map((q) => [q.id, 0]));
        const most = Math.max(...quiz.questions.map((q) => q.choices.length));
        for (let i = 0; i < most; i++) {
          const graded = await (
            await request.post("/api/training/quiz", {
              data: JSON.stringify({
                answers: Object.fromEntries(
                  quiz.questions.map((q) => [q.id, q.choices[i]?.id ?? -1])
                ),
                course: slug,
                quizId: quiz.id,
              }),
            })
          ).json();
          for (const q of quiz.questions)
            if (graded.results[q.id]) right.set(q.id, right.get(q.id)! + 1);
        }
        expect([...right.values()], `${slug} ${quiz.title}`).toEqual(
          quiz.questions.map(() => 1)
        );
      }
    }
  });

  test("practice quizzes are not needed to record completion", async ({
    request,
  }) => {
    const headers = {
      cookie: buildSessionCookieHeader(learner.shiftboardId),
    };
    for (const [code, slug] of codes) {
      const course = read(`public/training/courses/${slug}.json`);
      const body = await (
        await request.get(`/api/training/confirmation/${code}`, { headers })
      ).json();
      // "pagesLeft" (#954) lists unread pages too, so check quizzes by title
      const left: string[] = body.pagesLeft ?? body.quizzesLeft;
      const quizzes = quizzesOf(course);
      expect(left, slug).toEqual(
        expect.arrayContaining(
          quizzes.filter((q) => !q.optional).map((q) => q.title)
        )
      );
      for (const q of quizzes.filter((q) => q.optional))
        expect(left, slug).not.toContain(q.title);
    }
  });
});
