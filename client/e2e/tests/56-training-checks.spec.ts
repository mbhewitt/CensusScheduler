import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { courseChecks } from "../../src/lib/trainingChecks";
import { coursePages } from "../../src/lib/trainingPages";
import { makeTestVolunteer } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import {
  buildSessionCookieHeader,
  buildSessionCookieValue,
} from "../helpers/session";

// Quick checks between pages (#842): answered before moving on, the reason
// straight away, and a miss comes back until it's right.
const COURSE = "random-sampling";
const root = path.join(__dirname, "../..");
const json = (file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));
const course = json(`public/training/courses/${COURSE}.json`);
const key: Record<string, number> = json("src/lib/trainingAnswers.json")[COURSE];
const pages = coursePages(course);
const checks = courseChecks(course);
const checksOn = (i: number) => checks.filter((c) => c.after === pages[i].id);
const text = (id: number, choiceId: number) =>
  checks.find((c) => c.id === id)!.choices.find((c) => c.id === choiceId)!.text;
const first = pages.findIndex((_, i) => checksOn(i).length > 0);

const learner = makeTestVolunteer({
  shiftboardId: 9_000_842,
  playaName: "E2E Checker",
  worldName: "Quick Checker",
  email: "e2e-checks@test.local",
  passcode: "8420",
});
const clear = () =>
  getPool().execute(
    "DELETE FROM op_training_progress WHERE shiftboard_id = ?",
    [learner.shiftboardId]
  );

test.describe.serial("Training quick checks (#842)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(learner);
    await clear();
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("one question is checked on the server, with the answer", async ({
    request,
  }) => {
    const q = checks[0];
    const ask = (questionId: number, choiceId: number) =>
      request.post("/api/training/quiz", {
        data: JSON.stringify({ choiceId, course: COURSE, questionId }),
      });
    const wrong = q.choices.find((c) => c.id !== key[q.id])!.id;
    expect(await (await ask(q.id, wrong)).json()).toMatchObject({
      answer: key[q.id],
      correct: false,
    });
    expect((await (await ask(q.id, key[q.id])).json()).correct).toBe(true);
    expect((await ask(q.id, 1)).status()).toBe(404);
    expect((await ask(1, wrong)).status()).toBe(404);
  });

  test("answer before moving on; a miss comes back until it's right", async ({
    context,
    page,
    request,
  }) => {
    for (const p of pages.slice(0, first)) {
      const res = await request.post("/api/training/progress", {
        data: JSON.stringify({ course: COURSE, pageId: p.id }),
        headers: { cookie: buildSessionCookieHeader(learner.shiftboardId) },
      });
      expect(res.status()).toBe(200);
    }
    await context.addCookies([
      {
        name: "census-session",
        url: "http://localhost:3000",
        value: buildSessionCookieValue(learner.shiftboardId),
      },
    ]);
    const next = page.getByRole("link", { name: "Next" });
    const check = (id: number) => page.locator(`[data-check="${id}"]`);
    const choose = (id: number, choiceId: number) =>
      check(id)
        .getByRole("button", { exact: true, name: text(id, choiceId) })
        .click();

    const [missed] = checksOn(first);
    await page.goto(`/training/${COURSE}/${pages[first].id}`);
    await expect(
      page.getByRole("heading", { name: "Quick check" })
    ).toBeVisible();
    await page.keyboard.press("End");
    await expect(
      page.getByText("Answer the quick check to go on.")
    ).toBeVisible();
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await choose(
      missed.id,
      missed.choices.find((c) => c.id !== key[missed.id])!.id
    );
    await expect(check(missed.id)).toContainText("Not quite. The answer is:");
    await expect(next).not.toHaveAttribute("aria-disabled", "true"); // no block
    await next.click();

    // the next page asks only its own; the miss waits a page
    for (const c of checksOn(first + 1)) {
      await choose(c.id, key[c.id]);
      await expect(check(c.id)).toContainText("Right.");
    }
    await expect(check(missed.id)).toHaveCount(0);
    await page.keyboard.press("End");
    await next.click();

    await expect(page.getByText("One more look")).toBeVisible();
    await choose(missed.id, key[missed.id]);
    await expect(check(missed.id)).toContainText("Right.");
    await page.reload();
    await expect(page.getByText(`Page ${first + 3} of`)).toBeVisible();
    await expect(check(missed.id)).toHaveCount(0); // got it: gone for good
  });
});
