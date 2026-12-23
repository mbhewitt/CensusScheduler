import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

import { coursePages } from "../../src/lib/trainingPages";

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

// #954: a course is Hive's outline; pages open one at a time, in order.
const basics = coursePages(
  JSON.parse(
    readFileSync(
      path.join(__dirname, "../../public/training/courses/basics.json"),
      "utf8"
    )
  )
);
const reader = makeTestVolunteer({
  shiftboardId: 9_000_954,
  playaName: "E2E Page Reader",
  worldName: "Page Reader",
  email: "e2e-pages@test.local",
  passcode: "9540",
});
const clear = () =>
  getPool().execute(
    "DELETE FROM op_training_progress WHERE shiftboard_id = ?",
    [reader.shiftboardId]
  );

test.describe.serial("Training one page at a time (#954)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(reader);
    await assignRole(reader.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await clear();
  });
  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("progress is public; signed out nothing is recorded", async ({
    request,
  }) => {
    const get = await request.get("/api/training/progress?course=basics");
    expect(get.status()).toBe(200);
    expect(await get.json()).toEqual({ completed: false, done: [] });
    const post = await request.post("/api/training/progress", {
      data: { course: "basics", pageId: basics[0].id },
    });
    expect(await post.json()).toEqual({ recorded: false });
  });

  test("the next page opens once this one is read", async ({ page }) => {
    await signInAs(page, reader);
    await page.goto("/training/basics");
    const rows = page.locator(
      "main a.MuiListItemButton-root[href^='/training/basics/']"
    );
    await expect(rows).toHaveCount(1); // only the first page is open
    await expect(
      page.getByRole("img", { name: "Locked" }).first()
    ).toBeVisible();

    await rows.first().click();
    await expect(page.getByText(/Page 1 of \d+/)).toBeVisible();
    const next = page.getByRole("link", { name: "Next" });
    await expect(next).toHaveAttribute("aria-disabled", "true"); // not read yet
    await page.keyboard.press("End"); // read to the bottom
    await expect(next).not.toHaveAttribute("aria-disabled", "true");
    await next.click();
    await expect(page.getByText(/Page 2 of \d+/)).toBeVisible();

    await page.goto("/training/basics");
    await expect(page.getByRole("img", { name: "Done" })).toHaveCount(1);
    await expect(rows).toHaveCount(2);
  });

  test("a page further on, opened by its link, says to read the earlier ones", async ({
    page,
  }) => {
    await signInAs(page, reader);
    await page.goto(`/training/basics/${basics[5].id}`);
    await expect(page.getByText("Read the earlier pages first.")).toBeVisible();
    await expect(page.getByRole("link", { name: /^Go to / })).toBeVisible();
  });
});
