import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  deleteFullShift,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";

// #760 (Mew 2026-11-30): an invitee marks a lead shift Preferred; the
// scheduler drafts the assignment and publishes it (one email per person).

const ROLE_LEAD_INVITE_ID = 2000050;
const S = FUTURE_SHIFT;

test.describe.serial("Lead shifts", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    // earlier specs may have queued assignment mail for this volunteer
    await getPool().execute(
      "DELETE FROM op_email_queue WHERE category = 'assignment' AND `to` = ?",
      [SHIFT_VOLUNTEER.email]
    );
    await insertFullShift(S);
    await getPool().execute(
      "UPDATE op_position_type SET lead = 1, role_id = NULL WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await insertVolunteer(SHIFT_VOLUNTEER);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(SHIFT_VOLUNTEER.shiftboardId, ROLE_LEAD_INVITE_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    for (const v of [SHIFT_VOLUNTEER, ADMIN_VOLUNTEER])
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
  });
  test.afterAll(async () => {
    await getPool().execute(
      "DELETE FROM op_content WHERE slug = 'leadshifts.deadline'"
    );
    await getPool().execute(
      "DELETE FROM op_email_queue WHERE category = 'assignment' AND `to` = ?",
      [SHIFT_VOLUNTEER.email]
    );
    await cleanupAllTestData();
    await deleteFullShift(S);
    await closePool();
  });

  test("the answer-by line a scheduler publishes is shown", async ({
    page,
    request,
  }) => {
    const headers = { cookie: buildSessionCookieHeader(1) };
    const url = "/api/content/leadshifts.deadline";
    const draft = await (
      await request.put(url, {
        data: JSON.stringify({
          baseId: null,
          html: "<p>Please answer by Friday, June 4.</p>",
        }),
        headers,
      })
    ).json();
    expect(
      (
        await request.post(url, {
          data: JSON.stringify({ publish: draft.id }),
          headers,
        })
      ).status()
    ).toBe(200);
    await signInAs(page, SHIFT_VOLUNTEER);
    await page.goto("/lead-shifts");
    await expect(
      page.getByText("Please answer by Friday, June 4.")
    ).toBeVisible();
  });

  test("an invitee marks a shift; answers save", async ({ page }) => {
    await signInAs(page, SHIFT_VOLUNTEER);
    await page.goto("/lead-shifts");
    await expect(
      page.getByText(`${S.positionName} · ${S.shiftName}`)
    ).toBeVisible();
    // UX-30: a day and clock times, not database timestamps
    await expect(page.getByText("10:00 - 14:00")).toBeVisible();
    await expect(page.getByText(/\d{4}-\d{2}-\d{2}/)).toHaveCount(0);
    const preferred = page.getByRole("button", { name: "Preferred" });
    await preferred.click();
    await expect(page.getByText("(1 of 1 answered)")).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Saved.");
    await page.reload();
    await expect(preferred).toHaveAttribute("aria-pressed", "true");
    // the schedule is not theirs to see, and others' slots aren't theirs
    expect((await page.request.get("/api/lead-round/schedule")).status()).toBe(
      403
    );
    expect(
      (
        await page.request.put("/api/lead-round", {
          data: { pref: "preferred", timePositionId: 1 },
        })
      ).status()
    ).toBe(403);
  });

  test("the scheduler assigns and publishes", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/lead-shifts");
    await page.getByRole("tab", { name: "Schedule" }).click();
    const card = page
      .locator(".MuiCard-root")
      .filter({ hasText: S.positionName });
    await expect(card.getByText("Preferred")).toBeVisible();
    await card.getByRole("button", { name: "Assign" }).click();
    await expect(
      card.getByText(`${SHIFT_VOLUNTEER.playaName} (draft)`)
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Publish 1 drafted" }).click();
    await expect(page.getByText("Added 1 shifts for 1 people.")).toBeVisible();
    await expect(
      card.getByText(SHIFT_VOLUNTEER.playaName, { exact: true })
    ).toBeVisible();

    const db = getPool();
    const [signups] = await db.query<RowDataPacket[]>(
      "SELECT 1 FROM op_volunteer_shifts WHERE shiftboard_id = ? AND time_position_id = ? AND NOT remove_shift",
      [SHIFT_VOLUNTEER.shiftboardId, S.timePositionId]
    );
    expect(signups.length).toBe(1);
    const [mail] = await db.query<RowDataPacket[]>(
      "SELECT subject FROM op_email_queue WHERE category = 'assignment' AND `to` = ?",
      [SHIFT_VOLUNTEER.email]
    );
    expect(mail.map((m) => m.subject)).toEqual([
      "Census: your lead shifts (1)",
    ]);
  });
});
