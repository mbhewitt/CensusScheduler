import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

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

// #1063 item 5: opening the unsubscribe link asks before it stops emails.
const ROLE_EMAIL_UNSUBSCRIBED_ID = 2000020;
const volunteer = makeTestVolunteer({
  shiftboardId: 9_001_064,
  playaName: "E2E Unsubscriber",
  worldName: "Mail Tester",
  email: "e2e-unsubscriber@test.local",
  passcode: "1064",
});
const unsubscribed = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT 1 FROM op_volunteer_roles
    WHERE shiftboard_id = ? AND role_id = ? AND add_role AND NOT remove_role`,
    [volunteer.shiftboardId, ROLE_EMAIL_UNSUBSCRIBED_ID]
  );
  return rows.length === 1;
};

test.describe("Stop Census emails (#1063)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("signed out: the email link still goes through sign-in", async ({
    page,
  }) => {
    await page.goto("/unsubscribe");
    await expect(page).toHaveURL(/\/sign-in\?returnTo=%2Funsubscribe/);
  });

  test("one button, then done", async ({ page }) => {
    await signInAs(page, volunteer);
    await page.goto("/unsubscribe");
    await expect(page.getByText(volunteer.email)).toBeVisible();
    const stop = page.getByRole("button", { name: "Stop Census emails" });
    await expect(stop).toBeVisible();
    // merely opening the page changed nothing
    await page.waitForLoadState("networkidle");
    expect(await unsubscribed()).toBe(false);

    await stop.click();
    await expect(page.getByText("Census emails are stopped")).toBeVisible();
    await expect(stop).toHaveCount(0);
    expect(await unsubscribed()).toBe(true);
  });
});
