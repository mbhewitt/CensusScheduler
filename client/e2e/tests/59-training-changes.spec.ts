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

// Returning volunteers get "what changed since <year>" first.
const COURSE = "basics";
const CODE = "XQDDG";
const pages = coursePages(
  JSON.parse(
    readFileSync(
      path.join(__dirname, `../../public/training/courses/${COURSE}.json`),
      "utf8"
    )
  )
);
const id = freshId() + 100_000;
const veteran = makeTestVolunteer({
  shiftboardId: id,
  playaName: `E2E Old Hand ${id}`,
  worldName: "Returning Reader",
  email: `e2e-oldhand-${id}@test.local`,
  passcode: "8460",
});
const headers = { cookie: buildSessionCookieHeader(id) };
const ADMIN = 1;
const clearContent = () =>
  getPool().query("DELETE FROM op_content WHERE slug LIKE 'training.%'");

test.describe.serial("Training changes for returning volunteers", () => {
  test.beforeAll(async () => {
    await removeTraining();
    await cleanupAllTestData();
    await clearContent();
    await insertVolunteer(veteran);
    await agreeToStandards(veteran.shiftboardId);
  });
  test.afterAll(async () => {
    await getPool().query(
      "DELETE FROM op_training_progress WHERE shiftboard_id = ?",
      [id]
    );
    await clearContent();
    await removeTraining();
    await cleanupAllTestData();
    await closePool();
  });

  const get = async (request: import("@playwright/test").APIRequestContext) =>
    (
      await request.get(`/api/training/changes?course=${COURSE}`, { headers })
    ).json();

  test("only someone who finished it before sees anything", async ({
    request,
  }) => {
    expect(await get(request)).toEqual({ pages: [], since: null });
    await giveCompletion(id, CODE, "2025-08-15");
    expect((await get(request)).since).toBe("2025-08-15");
  });

  test("the callout leads to the changes, then on to the course", async ({
    page,
    request,
  }) => {
    // a trainer edits one page today
    const edited = pages[1];
    const admin = { cookie: buildSessionCookieHeader(ADMIN) };
    const draft = await (
      await request.put(`/api/content/${edited.contentSlug}`, {
        data: JSON.stringify({ baseId: null, html: "<p>E2E new rule</p>" }),
        headers: admin,
      })
    ).json();
    await request.post(`/api/content/${edited.contentSlug}`, {
      data: JSON.stringify({ publish: draft.id }),
      headers: admin,
    });
    expect((await get(request)).pages).toContainEqual({
      id: edited.id,
      isNew: false,
      title: edited.title,
    });

    await signInAs(page, veteran);
    await page.goto(`/training/${COURSE}`);
    await page.getByRole("link", { name: "What changed since 2025" }).click();
    await expect(
      page.getByRole("heading", { name: "What changed since 2025" })
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: edited.title })
    ).toHaveAttribute("href", `/training/${COURSE}/${edited.id}`);
    await page.getByRole("link", { name: "Continue to the course" }).click();
    await expect(page).toHaveURL(new RegExp(`/training/${COURSE}$`));
  });
});
