import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertVolunteer,
} from "../helpers/db";

// #1063 items 2 and 3.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_001_063,
  playaName: "E2E Picker",
  worldName: "Pick Tester",
  email: "e2e-picker@test.local",
  passcode: "1063",
});

test.describe("Public pages (#1063)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("picking more than 200 photos says how many were left out", async ({
    page,
  }) => {
    // the upload itself is not the point: answer each one without storing it
    let sent = 0;
    await page.route("**/api/photos", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ json: { id: ++sent }, status: 201 })
        : route.continue()
    );
    await signInAs(page, volunteer);
    await page.goto("/photos");
    await page.getByRole("checkbox").check();
    await page
      .locator('input[type="file"]')
      .first()
      .setInputFiles(
        Array.from({ length: 203 }, (_, i) => ({
          buffer: Buffer.from("x"),
          mimeType: "image/jpeg",
          name: `p${i + 1}.jpg`,
        }))
      );
    // the route announcer is an alert too
    await expect(
      page.getByRole("alert").filter({ hasText: "added" })
    ).toContainText("3 photos were left out, starting with p201.jpg", {
      timeout: 60_000,
    });
    expect(sent).toBe(200);
  });

  test("a visitor who is not signed in isn't offered an email", async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", {
        name: /Black Rock City Census Community on Hive/i,
      })
      .first()
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("These tablets have no internet");
    await expect(dialog).toContainText("https://");
    await expect(
      dialog.getByRole("button", { name: /Email this link to me/i })
    ).toHaveCount(0);
  });
});
