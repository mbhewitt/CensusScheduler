import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";

// #956: the course opens, every page shows, its quizzes can be passed, and
// passing records the completion role from its migration.
const SLUG = "airport-sampling-lead";
const CODE = "ASLD7";
const ROLE_ID = 2000071;
const root = path.join(__dirname, "../..");
const read = (file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
interface Question {
  id: number;
  text: string;
  after: number;
  choices: { id: number; text: string }[];
}
interface Node {
  id: number;
  title: string;
  blocks: { type: string; src?: string; alt?: string }[];
}
const course: {
  title: string;
  overview: Node;
  sections: (Node & {
    lessons: Node[];
    quizzes: (Node & { id: number; questions: Question[] })[];
  })[];
} = read(`public/training/courses/${SLUG}.json`);
const key: Record<string, number> = read("src/lib/trainingAnswers.json")[SLUG];
const why: Record<string, string> = read("src/lib/trainingWhy.json")[SLUG];
const quizzes = course.sections.flatMap((s) => s.quizzes);
const learner = makeTestVolunteer({
  shiftboardId: 9000971,
  playaName: "E2E Lead Course 071",
  worldName: "Lead Course 071",
  email: "e2e-lead-course-071@test.local",
  passcode: "0710",
});
const clear = async () => {
  await getPool().execute(
    "DELETE FROM op_training_quiz_pass WHERE shiftboard_id = ?",
    [learner.shiftboardId]
  );
  await getPool().execute(
    "DELETE FROM op_volunteer_roles WHERE shiftboard_id = ?",
    [learner.shiftboardId]
  );
};

test.describe.serial(`Lead course: ${SLUG} (#956)`, () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clear();
    await insertVolunteer(learner);
    await assignRole(learner.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("every question has a key, a why and a page; the why is not public", async ({
    request,
  }) => {
    for (const section of course.sections) {
      const pages = section.lessons.map((lesson) => lesson.id);
      for (const question of section.quizzes.flatMap((z) => z.questions)) {
        expect(question.choices.map((c) => c.id)).toContain(key[question.id]);
        expect(why[question.id]).toBeTruthy();
        expect(pages).toContain(question.after);
      }
    }
    const res = await request.get(`/training/courses/${SLUG}.json`);
    expect(res.status()).toBe(200);
    const text = await res.text();
    for (const reason of Object.values(why))
      expect(text).not.toContain(reason);
  });

  test("open the course, read it through, pass the quizzes, record it", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await signInAs(page, learner);
    await page.goto(`/training/confirmation/${CODE}`);
    await expect(page.getByText(/Almost there/)).toBeVisible();

    await page.goto(`/training/${SLUG}`);
    const main = page.locator("main");
    for (const s of course.sections) {
      await expect(
        main.getByText(s.title, { exact: true }).first()
      ).toBeVisible();
      for (const lesson of s.lessons)
        await expect(
          main.getByRole("heading", { exact: true, name: lesson.title }).first()
        ).toBeVisible();
    }
    const images = [
      course.overview,
      ...course.sections.flatMap((s) => [s, ...s.lessons]),
    ]
      .flatMap((n) => n.blocks)
      .filter((b) => b.type === "image");
    // CI checks out without Git LFS, so check the file is served, not decoded
    for (const image of images) {
      await expect(
        main.getByRole("img", { exact: true, name: image.alt })
      ).toHaveAttribute("src", image.src!);
      expect((await page.request.get(image.src!)).status()).toBe(200);
    }

    for (const quiz of quizzes) {
      const card = page
        .locator(".MuiCard-root")
        .filter({
          has: page.getByRole("heading", { exact: true, name: quiz.title }),
        });
      for (const [i, question] of quiz.questions.entries()) {
        const box = card
          .locator("div")
          .filter({
            has: page.getByText(`${i + 1}. ${question.text}`, { exact: true }),
          })
          .last();
        const right = question.choices.find((c) => c.id === key[question.id]);
        await box
          .getByRole("button", { exact: true, name: right!.text })
          .click();
      }
      await card.getByRole("button", { name: "Check answers" }).click();
      await expect(card.getByText("Passed: all correct.")).toBeVisible();
    }

    await page.getByRole("link", { name: "Record my completion" }).click();
    await expect(page.getByText(/confirming completion of/)).toBeVisible();
    const [rows] = await getPool().query<import("mysql2").RowDataPacket[]>(
      "SELECT role_id FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ?",
      [learner.shiftboardId, ROLE_ID]
    );
    expect(rows).toHaveLength(1);
  });
});
