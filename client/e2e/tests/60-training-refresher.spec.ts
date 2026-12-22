import { expect, test } from "@playwright/test";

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

// Spaced refresher: appears on the checklist weeks after a course, records
// that it was done, and goes away.
const make = (offset: number, pin: string) => {
  const id = freshId() + offset;
  return makeTestVolunteer({
    shiftboardId: id,
    playaName: `E2E Refresher ${id}`,
    worldName: "Spaced Practice",
    email: `e2e-refresher-${id}@test.local`,
    passcode: pin,
  });
};
const due = make(200_000, "8470");
const fresh = make(300_000, "8480");
const daysAgo = (n: number) =>
  new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

test.describe.serial("Training refresher", () => {
  test.beforeAll(async () => {
    await removeTraining();
    await cleanupAllTestData();
    await insertVolunteer(due);
    await agreeToStandards(due.shiftboardId);
    await insertVolunteer(fresh);
    await giveCompletion(due.shiftboardId, "AH73H", daysAgo(60));
    await giveCompletion(fresh.shiftboardId, "AH73H", daysAgo(2));
  });
  test.afterAll(async () => {
    await getPool().query(
      "DELETE FROM op_training_refresher WHERE shiftboard_id IN (?)",
      [[due.shiftboardId, fresh.shiftboardId]]
    );
    await removeTraining();
    await cleanupAllTestData();
    await closePool();
  });

  const get = async (
    request: import("@playwright/test").APIRequestContext,
    id: number
  ) =>
    (
      await request.get("/api/training/refresher", {
        headers: { cookie: buildSessionCookieHeader(id) },
      })
    ).json();

  test("only due weeks after a course; no answer key", async ({ request }) => {
    expect(await get(request, fresh.shiftboardId)).toEqual({
      doneOn: null,
      questions: [],
    });
    const early = await request.post("/api/training/refresher", {
      headers: { cookie: buildSessionCookieHeader(fresh.shiftboardId) },
    });
    expect(early.status()).toBe(409);
    const { questions } = await get(request, due.shiftboardId);
    expect(questions).toHaveLength(6);
    expect(JSON.stringify(questions)).not.toContain('"answer"');
  });

  test("do it from the checklist", async ({ page, request }) => {
    test.slow(); // six round trips
    await signInAs(page, due);
    await page.goto(`/volunteers/${due.shiftboardId}/info`);
    await expect(
      page.getByText("Two-minute training refresher")
    ).toBeVisible();
    await page.getByRole("button", { name: "Start the refresher" }).click();
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByText(`Question ${i} of 6`)).toBeVisible();
      await page.locator("[data-check]").getByRole("button").first().click();
      await page
        .getByRole("button", { name: i === 6 ? "Finish" : "Next question" })
        .click();
    }
    await expect
      .poll(async () => (await get(request, due.shiftboardId)).questions)
      .toEqual([]);
    expect((await get(request, due.shiftboardId)).doneOn).not.toBeNull();
    await expect(
      page.getByRole("button", { name: "Start the refresher" })
    ).toHaveCount(0);
  });
});
