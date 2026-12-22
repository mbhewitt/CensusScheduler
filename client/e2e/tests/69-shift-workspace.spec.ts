import { expect, request, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import {
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  IDS,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";
import { buildSessionCookieHeader } from "../helpers/session";

// #763: the current shift in one place, with what is left before close-out.
// Synthetic text only.
const S = CURRENT_SHIFT;
const WORK_SLOT = IDS.testTimePosition + 70; // non-lead position on S
const LEAD = makeTestVolunteer({
  playaName: "E2E Lead Ann",
  shiftboardId: IDS.volunteer1,
});
const WORKER = SHIFT_VOLUNTEER;
const IDLE = makeTestVolunteer({
  playaName: "E2E Idle",
  shiftboardId: IDS.volunteer2,
});
const STEP = "Count the pencils";
const SLUG = "shift.checklist.e2e-test-category";

const clear = async () => {
  await getPool().execute("DELETE FROM op_content WHERE slug = ?", [SLUG]);
  await getPool().execute(
    "DELETE FROM op_checklist_tick WHERE shift_times_id = ?",
    [S.shiftTimesId]
  );
};
const ticked = async () => {
  const [rows] = await getPool().query(
    "SELECT COUNT(*) AS n FROM op_checklist_tick WHERE shift_times_id = ? AND ticked",
    [S.shiftTimesId]
  );
  return Number((rows as { n: number }[])[0].n);
};

test.describe("shift workspace (#763)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clear();
    const db = getPool();
    for (const v of [LEAD, WORKER, IDLE]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertFullShift(S);
    await insertFullShift(FUTURE_SHIFT); // supplies the non-lead position type
    await db.query(
      "UPDATE op_position_type SET `lead` = 1 WHERE position_type_id = ?",
      [S.positionTypeId]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 5, 0, 1)`,
      [WORK_SLOT, S.shiftTimesId, FUTURE_SHIFT.positionTypeId]
    );
    await insertVolunteerShift(LEAD.shiftboardId, S.timePositionId);
    await insertVolunteerShift(WORKER.shiftboardId, WORK_SLOT);

    const admin = await request.newContext({
      baseURL: "http://localhost:3000",
      extraHTTPHeaders: { Cookie: buildSessionCookieHeader(1) },
    });
    const draft = await (
      await admin.put(`/api/content/${SLUG}`, {
        data: JSON.stringify({
          baseId: null,
          html: `<ul><li><p>${STEP}</p></li></ul>`,
        }),
      })
    ).json();
    await admin.post(`/api/content/${SLUG}`, {
      data: JSON.stringify({ publish: draft.id }),
    });
    await admin.dispose();
  });

  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("a lead goes to the current shift and closes it out", async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ height: 768, width: 1024 }); // the tablet
    await signInAs(page, LEAD);
    await page.goto("/shifts");
    await page
      .getByRole("link", { name: `My current shift: ${S.positionName}` })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/shifts/${S.shiftTimesId}/volunteers$`)
    );

    await page.getByRole("button", { name: "Close out" }).click();
    await expect(page.getByText(/Not checked in: .*E2E Shifty/)).toBeVisible();
    await expect(page.getByText(/1 of 1 steps not ticked/)).toBeVisible();

    await getPool().execute(
      "UPDATE op_volunteer_shifts SET checked_in = 1 WHERE time_position_id IN (?, ?)",
      [S.timePositionId, WORK_SLOT]
    );
    await page.reload();

    // #745 + #746: a tick without signal stays on the tablet, then is sent
    await page
      .getByRole("button", { name: /checklist \(0 of 1\)/ })
      .click();
    const box = page.getByRole("checkbox", { name: STEP });
    await expect(box).toBeVisible();
    await context.setOffline(true);
    await box.check();
    await expect(box).toBeChecked();
    await expect(page.getByText("Not sent yet", { exact: true })).toBeVisible();
    await expect(
      page.getByText("1 saved on this tablet, not sent yet.")
    ).toBeVisible();
    expect(await ticked()).toBe(0);
    await context.setOffline(false);
    await expect(page.getByText("All sent")).toBeVisible();
    await expect(page.getByText(/E2E Lead Ann, /)).toBeVisible();
    expect(await ticked()).toBe(1);

    await page.getByRole("button", { name: "Close out (1 to review)" }).click();
    await page.getByRole("button", { name: "Review E2E Shifty" }).click();
    await page.getByLabel("Notes").fill("synthetic: kept the tally straight");
    await page.getByRole("button", { name: "Update review" }).click();
    await expect(page.getByText(/Shift fully synced/)).toBeVisible();
  });

  test("no shortcut without a shift on now", async ({ page }) => {
    await signInAs(page, IDLE);
    const mine = page.waitForResponse(
      `**/api/volunteers/${IDLE.shiftboardId}/shifts`
    );
    await page.goto("/shifts");
    await mine;
    await expect(
      page.getByRole("link", { name: /My current shift/ })
    ).toHaveCount(0);
  });
});
