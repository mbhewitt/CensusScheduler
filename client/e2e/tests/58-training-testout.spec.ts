import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { coursePages } from "../../src/lib/trainingPages";
import { makeTestVolunteer, signInAs } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  agreeToStandards,
  freshId,
  giveCompletion,
  removeTraining,
} from "../helpers/training";

// Returning volunteers can test out: only with a completion from an earlier
// year, 8 of 10 passes, and then every page counts as read.
const COURSE = "random-sampling";
const CODE = "AH73H";
const root = path.join(__dirname, "../..");
const json = (file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const key: Record<string, number> = json("src/lib/trainingAnswers.json")[COURSE];
const pages = coursePages(json(`public/training/courses/${COURSE}.json`));

const id = freshId();
const veteran = makeTestVolunteer({
  shiftboardId: id,
  playaName: `E2E Veteran ${id}`,
  worldName: "Returning Tester",
  email: `e2e-veteran-${id}@test.local`,
  passcode: "8450",
});
const headers = { cookie: buildSessionCookieHeader(id) };

test.describe.serial("Training test-out for returning volunteers", () => {
  test.beforeAll(async () => {
    await removeTraining();
    await cleanupAllTestData();
    await insertVolunteer(veteran);
    await agreeToStandards(veteran.shiftboardId);
  });
  test.afterAll(async () => {
    for (const t of ["op_training_testout", "op_training_progress"])
      await getPool().query(`DELETE FROM ${t} WHERE shiftboard_id = ?`, [id]);
    await removeTraining();
    await cleanupAllTestData();
    await closePool();
  });

  const get = async (request: import("@playwright/test").APIRequestContext) =>
    (
      await request.get(`/api/training/testout?course=${COURSE}`, { headers })
    ).json();

  test("no earlier completion, no test-out", async ({ request }) => {
    expect(await get(request)).toMatchObject({ quiz: null, since: null });
    const res = await request.post("/api/training/testout", {
      data: JSON.stringify({ answers: {}, course: COURSE }),
      headers,
    });
    expect(res.status()).toBe(403);
    const signedOut = await request.get(
      `/api/training/testout?course=${COURSE}`,
      { headers: { cookie: "" } }
    );
    expect(signedOut.status()).toBe(401);
  });

  test("fail says only the score; pass opens the whole course", async ({
    page,
    request,
  }) => {
    await giveCompletion(id, CODE, "2025-08-15");
    const data = await get(request);
    expect(data.since).toBe("2025-08-15");
    expect(data.quiz.questions).toHaveLength(10);
    expect(JSON.stringify(data.quiz)).not.toContain('"answer"');
    expect((await get(request)).quiz).toEqual(data.quiz); // same draw on reload

    const failed = await request.post("/api/training/testout", {
      data: JSON.stringify({ answers: {}, course: COURSE }),
      headers,
    });
    expect(await failed.json()).toEqual({
      correct: 0,
      passed: false,
      total: 10,
    });

    await signInAs(page, veteran);
    await page.goto(`/training/${COURSE}`);
    await expect(
      page.getByText("You finished this course in 2025")
    ).toBeVisible();
    await page.getByRole("button", { name: "Take the test-out quiz" }).click();
    for (const q of data.quiz.questions) {
      const right = q.choices.find(
        (c: { id: number }) => c.id === key[q.id]
      ).text;
      await page
        .locator("p", { hasText: q.text })
        .first()
        .locator("xpath=..")
        .getByRole("button", { exact: true, name: right })
        .click();
    }
    await page.getByRole("button", { name: "Check answers" }).click();
    await expect(page.getByText("You tested out of this course")).toBeVisible();
    const progress = await (
      await request.get(`/api/training/progress?course=${COURSE}`, { headers })
    ).json();
    expect(progress.done).toHaveLength(pages.length);
  });

  test("three tries a year, then read the course", async ({ request }) => {
    const submit = () =>
      request.post("/api/training/testout", {
        data: JSON.stringify({ answers: {}, course: COURSE }),
        headers,
      });
    // one fail and one pass so far
    expect((await submit()).status()).toBe(200);
    expect((await submit()).status()).toBe(403);
    expect((await get(request)).quiz).toBeNull();
  });
});
