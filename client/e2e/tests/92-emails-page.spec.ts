import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";
import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// The Emails page opens for the people who can edit emails.
const ROLE_CONTENT_EDITOR_ID = 2000047;
const editor = makeTestVolunteer({
  playaName: "E2E Mail Editor",
  shiftboardId: 9_002_830,
});
const volunteer = makeTestVolunteer({
  playaName: "E2E Mail Reader",
  shiftboardId: 9_002_831,
});

test.describe("Emails page", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [editor, volunteer]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(editor.shiftboardId, ROLE_CONTENT_EDITOR_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a content editor reads and edits it", async ({ page }) => {
    await signInAs(page, editor);
    await page.goto("/emails");
    await expect(
      page.getByText("The subject and text of the emails the app sends.")
    ).toBeVisible();
  });

  test("another volunteer is told they cannot view it", async ({ page }) => {
    await signInAs(page, volunteer);
    await page.goto("/emails");
    await expect(
      page.getByText("You don't have permission to view this page.")
    ).toBeVisible();
    await expect(page.getByText("The subject and text")).toHaveCount(0);
  });
});
