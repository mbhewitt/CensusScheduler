import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { coursePages } from "../../src/lib/trainingPages";
import { blocksToHtml } from "../../src/utils/trainingHtml";
import { makeTestVolunteer, signInAsBuiltinAdmin } from "../fixtures/test-data";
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

// A "what would you do?" block: the same exercise from the course JSON and
// from text published in the training editor.
const COURSE = "basics";
const ADMIN = 1; // builtin SuperAdmin
const pages = coursePages(
  JSON.parse(
    readFileSync(
      path.join(__dirname, `../../public/training/courses/${COURSE}.json`),
      "utf8"
    )
  )
);
const index = pages.findIndex((p) =>
  p.blocks.some((b) => b.type === "scenario")
);
const block = pages[index].blocks.find((b) => b.type === "scenario")!;
const scenario = block as Extract<typeof block, { type: "scenario" }>;
const best = scenario.choices.find((c) => c.best)!;
const other = scenario.choices.find((c) => !c.best)!;

const learner = makeTestVolunteer({
  shiftboardId: 9_000_843,
  playaName: "E2E Scenario",
  worldName: "Scenario Tester",
  email: "e2e-scenario@test.local",
  passcode: "8430",
});
const clear = async () => {
  await getPool().execute(
    "DELETE FROM op_training_progress WHERE shiftboard_id = ?",
    [learner.shiftboardId]
  );
  await getPool().execute("DELETE FROM op_content WHERE slug LIKE 'training.%'");
};

test.describe.serial("Training scenarios", () => {
  test.beforeAll(async ({ request }) => {
    await cleanupAllTestData();
    await insertVolunteer(learner);
    await clear();
    for (const p of pages.slice(0, index)) {
      await request.post("/api/training/progress", {
        data: JSON.stringify({ course: COURSE, pageId: p.id }),
        headers: { cookie: buildSessionCookieHeader(learner.shiftboardId) },
      });
    }
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });
  test.beforeEach(async ({ context }) => {
    await context.addCookies([
      {
        name: "census-session",
        url: "http://localhost:3000",
        value: buildSessionCookieValue(learner.shiftboardId),
      },
    ]);
  });

  const tryBoth = async (page: import("@playwright/test").Page) => {
    const box = page.locator("[data-scenario]");
    await expect(box).toContainText(scenario.situation);
    await box.getByRole("button", { exact: true, name: other.text }).press(
      "Enter"
    );
    await expect(box).toContainText("There's a better choice");
    await expect(box).toContainText(other.outcome);
    await expect(box).toContainText(`Best: ${best.text}`);
    await box.getByRole("button", { exact: true, name: best.text }).click();
    await expect(box).toContainText("That's the best choice");
    await expect(box).toContainText(scenario.why);
  };

  test("pick a choice, see what happens and why", async ({ page }) => {
    await page.goto(`/training/${COURSE}/${pages[index].id}`);
    await tryBoth(page);
  });

  test("still an exercise after the page is edited and published", async ({
    page,
    request,
  }) => {
    const headers = { cookie: buildSessionCookieHeader(ADMIN) };
    const slug = pages[index].contentSlug;
    const draft = await (
      await request.put(`/api/content/${slug}`, {
        data: JSON.stringify({
          baseId: null,
          html: `<p>E2E edited page</p>${blocksToHtml(pages[index].blocks)}`,
        }),
        headers,
      })
    ).json();
    const res = await request.post(`/api/content/${slug}`, {
      data: JSON.stringify({ publish: draft.id }),
      headers,
    });
    expect(res.status()).toBe(200);
    await page.goto(`/training/${COURSE}/${pages[index].id}`);
    await expect(page.getByText("E2E edited page")).toBeVisible();
    await tryBoth(page);
  });

  test("an editor can add one from the toolbar", async ({ context, page }) => {
    await context.clearCookies();
    await signInAsBuiltinAdmin(page);
    await page.goto(`/training/${COURSE}/${pages[0].id}`);
    await page.getByRole("button", { name: "Edit" }).first().click();
    await page
      .getByRole("button", { name: 'Add a "What would you do?" scenario' })
      .click();
    await expect(page.locator(".ProseMirror table")).toContainText(
      "What would you do?"
    );
    await page.getByRole("button", { name: "Cancel" }).click();
  });
});
