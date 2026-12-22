import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// P39 (UX-08): a typed review is kept on the server for its author, and for
// nobody else.
const TEXT = "E2E typed and not saved yet";
const otherAdmin = makeTestVolunteer({
  shiftboardId: 9_000_590,
  playaName: "E2E Other Admin",
  worldName: "Other Admin",
  email: "e2e-other-admin@test.local",
  passcode: "5900",
});
const cleanup = () =>
  getPool().query("DELETE FROM op_review_drafts WHERE shiftboard_id = ?", [
    SHIFT_VOLUNTEER.shiftboardId,
  ]);
const drafts = async () => {
  const [rows] = await getPool().query(
    "SELECT notes FROM op_review_drafts WHERE shiftboard_id = ?",
    [SHIFT_VOLUNTEER.shiftboardId]
  );
  return (rows as { notes: string }[]).map((r) => r.notes);
};

test.describe("Review drafts", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanup();
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(
      SHIFT_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    for (const admin of [ADMIN_VOLUNTEER, otherAdmin]) {
      await insertVolunteer(admin);
      await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
    }
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await cleanup();
    await cleanupAllTestData();
    await closePool();
  });

  test("closing keeps it for the author; saving and Cancel delete it", async ({
    page,
    request,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    const review = page
      .getByRole("row")
      .filter({ hasText: "E2E Shifty" })
      .getByRole("button", { name: "Review" });
    const dialog = page.getByRole("dialog");
    const notes = page.getByLabel("Notes");
    const restored = page.getByText("This is what you typed before");

    // an outside tap closes without asking: nothing is lost
    await review.click();
    await notes.fill(TEXT);
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await expect.poll(drafts).toEqual([TEXT]);

    await page.reload();
    await review.click();
    await expect(restored).toBeVisible();
    await expect(notes).toHaveValue(TEXT);
    // never in the browser: the tablet is shared
    expect(
      await page.evaluate(() =>
        JSON.stringify([{ ...localStorage }, { ...sessionStorage }])
      )
    ).not.toContain(TEXT);

    // only the author reads it, and the person reviewed gets nothing at all
    const read = (who: number) =>
      request.get(
        `/api/review-drafts?shiftboardId=${SHIFT_VOLUNTEER.shiftboardId}&timePositionId=${FUTURE_SHIFT.timePositionId}`,
        { headers: { Cookie: buildSessionCookieHeader(who) } }
      );
    expect((await (await read(otherAdmin.shiftboardId)).json()).draft).toBe(
      null
    );
    expect((await read(SHIFT_VOLUNTEER.shiftboardId)).status()).toBe(403);

    // saved: the draft is gone
    await page.getByRole("button", { name: "Update review" }).click();
    await expect(page.getByText(/has been updated/)).toBeVisible();
    await expect.poll(drafts).toEqual([]);

    // Cancel throws it away
    await review.click();
    await notes.fill(`${TEXT} again`);
    await expect.poll(drafts).toEqual([`${TEXT} again`]);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect.poll(drafts).toEqual([]);
  });
});
