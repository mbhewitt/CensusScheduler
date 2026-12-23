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

// Progress map: how far, how long left, and resume; and on a shared tablet
// one person's reading never shows as the next person's.
const COURSE = "basics";
const pages = coursePages(
  JSON.parse(
    readFileSync(
      path.join(__dirname, `../../public/training/courses/${COURSE}.json`),
      "utf8"
    )
  )
);
const learner = makeTestVolunteer({
  shiftboardId: 9_000_844,
  playaName: "E2E Mapper",
  worldName: "Progress Mapper",
  email: "e2e-map@test.local",
  passcode: "8440",
});
const clear = () =>
  getPool().execute(
    "DELETE FROM op_training_progress WHERE shiftboard_id = ?",
    [learner.shiftboardId]
  );

test.describe.serial("Training progress map", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(learner);
    // has signed the Behavioral Standards, so isn't sent off to sign them
    await getPool().execute(
      `INSERT IGNORE INTO op_volunteer_roles (shiftboard_id, role_id, add_role, remove_role)
      VALUES (?, 1000012, true, false)`,
      [learner.shiftboardId]
    );
    await clear();
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("start, resume, and not someone else's pages", async ({ page }) => {
    const map = page.getByRole("progressbar", { name: "Course progress" });

    // someone reads a page signed out
    await page.goto(`/training/${COURSE}`);
    await expect(
      page.getByRole("link", { name: `Start: ${pages[0].title}` })
    ).toBeVisible();
    await page.goto(`/training/${COURSE}/${pages[0].id}`);
    // the page's text arrives after the reader's progress does
    await expect(
      page.getByRole("heading", { level: 2, name: pages[0].title })
    ).toBeVisible();
    // again if late images pushed the bottom of the page away
    await expect(async () => {
      await page.keyboard.press("End");
      await expect(
        page.getByRole("link", { name: "Next" })
      ).not.toHaveAttribute("aria-disabled", "true", { timeout: 1000 });
    }).toPass();
    await page.goto(`/training/${COURSE}`);
    await expect(map).toHaveAttribute(
      "aria-valuetext",
      new RegExp(`^1 of ${pages.length} pages done · about \\d+ min left$`)
    );
    await page.getByRole("link", { name: `Resume: ${pages[1].title}` }).click();
    await expect(page).toHaveURL(new RegExp(`/${pages[1].id}$`));

    // the next person signs in on the same tablet: nothing carried over
    await signInAs(page, learner);
    await page.goto(`/training/${COURSE}`);
    await expect(
      page.getByRole("link", { name: `Start: ${pages[0].title}` })
    ).toBeVisible();
  });
});
