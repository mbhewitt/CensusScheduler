import { expect, test } from "@playwright/test";

import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { makeTestVolunteer, signInAsBuiltinAdmin } from "../fixtures/test-data";

// #523: the account/checklist page destructured an API error body and threw
// "Cannot read properties of undefined (reading 'includes')" for any id with no
// live app account (never created, or soft-deleted).
const GONE = makeTestVolunteer({ shiftboardId: 9_000_521 });
const NEVER = 9_000_522;

test.describe("Volunteer page with no app account (#523)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(GONE);
    await getPool().execute(
      "UPDATE op_volunteers SET delete_volunteer = 1 WHERE shiftboard_id = ?",
      [GONE.shiftboardId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("shows the error page instead of crashing", async ({ page }) => {
    const thrown: string[] = [];
    page.on("pageerror", (e) => thrown.push(e.message));
    await signInAsBuiltinAdmin(page);

    for (const id of [NEVER, GONE.shiftboardId]) {
      await page.goto(`/volunteers/${id}/account`);
      await expect(page).toHaveURL(new RegExp(`/volunteers/${id}/info`));
      await expect(page.getByRole("heading", { name: "Error" })).toBeVisible();
    }
    expect(thrown).toEqual([]);
  });
});
