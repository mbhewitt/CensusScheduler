import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { coursePages } from "../../src/lib/trainingPages";
import { makeTestVolunteer } from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #817: quizzes are graded on the server, the answer key never ships, and
// "Record my completion" needs every quiz in the course passed.
const COURSE = "databeast";
const CODE = "PZBWG";
const ROLE_VOLUNTEER_COORDINATOR_ID = 2000052;
const root = path.join(__dirname, "../..");
const course = JSON.parse(
  readFileSync(
    path.join(root, "public/training/courses/databeast.json"),
    "utf8"
  )
);
const key: Record<string, number> = JSON.parse(
  readFileSync(path.join(root, "src/lib/trainingAnswers.json"), "utf8")
)[COURSE];
const quizzes: { id: number; questions: { id: number }[] }[] =
  course.ungroupedQuizzes;
const learner = makeTestVolunteer({
  shiftboardId: 9_000_817,
  playaName: "E2E Quiz Taker",
  worldName: "Quiz Taker",
  email: "e2e-quiz@test.local",
  passcode: "8170",
});
const coordinator = makeTestVolunteer({
  shiftboardId: 9_000_818,
  playaName: "E2E Coordinator",
  worldName: "Vol Coord",
  email: "e2e-vc@test.local",
  passcode: "8180",
});
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const answersFor = (quiz: (typeof quizzes)[number], right: boolean) =>
  Object.fromEntries(quiz.questions.map((q) => [q.id, right ? key[q.id] : -1]));

test.describe.serial("Training quizzes (#817)", () => {
  let roleId = 0;

  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [learner, coordinator]) await insertVolunteer(v);
    await assignRole(coordinator.shiftboardId, ROLE_VOLUNTEER_COORDINATOR_ID);
    await db.execute(
      `INSERT IGNORE INTO op_roles (role_id, role, display, create_role, delete_role, role_src)
       VALUES (2000817, 'TrainingDataBeastComplete', 0, 1, 0, 'tablet')`
    );
    await db.execute(
      `INSERT IGNORE INTO op_trainings (training_name, role_id, code, url, create_training)
       VALUES ('DataBeast', 2000817, ?, '', 1)`,
      [CODE]
    );
    const [[row]] = await db.query<import("mysql2").RowDataPacket[]>(
      "SELECT role_id FROM op_trainings WHERE code = ?",
      [CODE]
    );
    roleId = row.role_id;
    for (const t of ["op_training_quiz_pass", "op_training_progress"])
      await db.execute(`DELETE FROM ${t} WHERE shiftboard_id = ?`, [
        learner.shiftboardId,
      ]);
  });
  test.afterAll(async () => {
    const db = getPool();
    for (const t of ["op_training_quiz_pass", "op_training_progress"])
      await db.execute(`DELETE FROM ${t} WHERE shiftboard_id = ?`, [
        learner.shiftboardId,
      ]);
    await db.execute("DELETE FROM op_volunteer_roles WHERE shiftboard_id = ?", [
      learner.shiftboardId,
    ]);
    await db.execute("DELETE FROM op_content WHERE slug = 'training.e2e.817'");
    await cleanupAllTestData();
    await closePool();
  });

  test("the public course has no answer key", async ({ request }) => {
    const text = await (
      await request.get(`/training/courses/${COURSE}.json`)
    ).text();
    expect(text).toContain(String(quizzes[0].questions[0].id));
    expect(text).not.toContain('"correct"');
    // signed out, practice still works (nothing is recorded)
    const res = await request.post("/api/training/quiz", {
      data: JSON.stringify({
        answers: answersFor(quizzes[0], true),
        course: COURSE,
        quizId: quizzes[0].id,
      }),
    });
    expect(res.status()).toBe(200);
    expect((await res.json()).passed).toBe(true);
  });

  test("completion waits until every quiz is passed", async ({ request }) => {
    const headers = as(learner.shiftboardId);
    const grade = (quiz: (typeof quizzes)[number], right: boolean) =>
      request.post("/api/training/quiz", {
        data: JSON.stringify({
          answers: answersFor(quiz, right),
          course: COURSE,
          quizId: quiz.id,
        }),
        headers,
      });
    const confirm = () =>
      request.post(`/api/training/confirmation/${CODE}`, {
        data: "{}",
        headers,
      });

    const wrong = await (await grade(quizzes[0], false)).json();
    expect(wrong.passed).toBe(false);
    expect(Object.values(wrong.results).every((r) => r === false)).toBe(true);
    expect((await confirm()).status()).toBe(409);

    expect((await (await grade(quizzes[0], true)).json()).passed).toBe(true);
    const left = await (
      await request.get(`/api/training/confirmation/${CODE}`, { headers })
    ).json();
    expect(left.pagesLeft).toContain(course.ungroupedQuizzes[1].title);
    expect(left.pagesLeft).not.toContain(course.ungroupedQuizzes[0].title);
    expect((await confirm()).status()).toBe(409);

    expect((await (await grade(quizzes[1], true)).json()).passed).toBe(true);
    // #954: and every page read, in order
    expect((await confirm()).status()).toBe(409);
    const reading = coursePages(course).filter((p) => p.kind !== "quiz");
    const read = (pageId: number) =>
      request.post("/api/training/progress", {
        data: JSON.stringify({ course: COURSE, pageId }),
        headers,
      });
    expect((await read(reading[1].id)).status()).toBe(409); // skipped one
    for (const p of reading) expect((await read(p.id)).status()).toBe(200);
    expect([200, 201]).toContain((await confirm()).status());
    const [roles] = await getPool().query<import("mysql2").RowDataPacket[]>(
      "SELECT 1 FROM op_volunteer_roles WHERE shiftboard_id = ? AND role_id = ? AND remove_role = false",
      [learner.shiftboardId, roleId]
    );
    expect(roles).toHaveLength(1);
  });

  test("a checked answer is green or red, not brand pink", async ({ page }) => {
    // signed out, the quiz page opens once this tab has the pages before it (#954)
    const pages = coursePages(course);
    const at = pages.findIndex((p) => p.id === course.ungroupedQuizzes[0].id);
    await page.addInitScript(
      ([name, done]) => sessionStorage.setItem(name, done),
      [
        `census-training-done:${COURSE}:0`,
        JSON.stringify(pages.slice(0, at).map((p) => p.id)),
      ]
    );
    await page.goto(`/training/${COURSE}/${pages[at].id}`);
    const [first, second] = (
      course.ungroupedQuizzes[0] as {
        questions: { id: number; choices: { id: number; text: string }[] }[];
      }
    ).questions;
    const button = (q: typeof first, right: boolean) =>
      page
        .getByRole("button", {
          exact: true,
          name: q.choices.find((c) => (c.id === key[q.id]) === right)!.text,
        })
        .first();
    await button(first, true).click();
    await button(second, false).click();
    await page.getByRole("button", { name: "Check answers" }).first().click();
    await expect(button(first, true)).toHaveCSS(
      "background-color",
      "rgb(46, 125, 50)"
    );
    await expect(button(second, false)).toHaveCSS(
      "background-color",
      "rgb(211, 47, 47)"
    );
  });

  test("a Volunteer Coordinator edits training pages only", async ({
    request,
  }) => {
    const save = (slug: string) =>
      request.put(`/api/content/${slug}`, {
        data: JSON.stringify({ baseId: null, html: "<p>E2E edit</p>" }),
        headers: as(coordinator.shiftboardId),
      });
    expect((await save("training.e2e.817")).status()).toBe(200);
    expect((await save("home.e2e817")).status()).toBe(403);
  });
});
