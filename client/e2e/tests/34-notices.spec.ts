import { expect, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #882: shift notices by tag — text in op_content notice.<tag>, tags on a
// shift time / type / category / position, shown on Shift Detail, in the
// sign-up dialog and in assignment emails.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_710,
  playaName: "E2E NoticeReader",
  worldName: "Notice Reader",
  email: "e2e-notice@test.local",
  passcode: "7171",
});
const SHIFT = FUTURE_SHIFT;
const TAG = "e2e-bring-bike";
const POS_TAG = "e2e-sampler-only";
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);
const cleanNotices = async () => {
  const db = getPool();
  await db.execute("DELETE FROM op_notice_tags WHERE tag LIKE 'e2e-%'");
  await db.execute("DELETE FROM op_content WHERE slug LIKE 'notice.e2e-%'");
  await db.execute("DELETE FROM op_email_queue WHERE `to` = ?", [
    volunteer.email,
  ]);
};

test.describe("shift notices (#882)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await cleanNotices();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(volunteer.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertFullShift(SHIFT);
  });

  test.afterAll(async () => {
    await cleanNotices();
    await cleanupAllTestData();
    await closePool();
  });

  test("tags show on the shift, its positions and the email", async ({
    request,
  }) => {
    const tag = (kind: string, id: number, tags: string[]) =>
      request.put("/api/notices", {
        data: JSON.stringify({ id, kind, tags }),
        headers: admin(),
      });
    const text = (slug: string, html: string) =>
      request.put(`/api/content/notice.${slug}`, {
        data: JSON.stringify({ baseId: null, html }),
        headers: admin(),
      });

    // guards
    expect(
      (
        await request.put("/api/notices", {
          data: JSON.stringify({ id: SHIFT.shiftTimesId, kind: "time", tags: [] }),
          headers: as(volunteer.shiftboardId),
        })
      ).status()
    ).toBe(403);
    expect((await tag("shelf", SHIFT.shiftTimesId, [])).status()).toBe(400);
    expect((await tag("time", SHIFT.shiftTimesId, ["Bad Tag"])).status()).toBe(
      400
    );

    expect((await text(TAG, "<p>Bring a <strong>bike</strong></p>")).status()).toBe(200);
    expect((await text(POS_TAG, "<p>Samplers only</p>")).status()).toBe(200);
    // on the time AND its type: shown once
    expect((await tag("time", SHIFT.shiftTimesId, [TAG])).status()).toBe(200);
    expect((await tag("type", SHIFT.shiftNameId, [TAG])).status()).toBe(200);
    expect(
      (await tag("position", SHIFT.positionTypeId, [POS_TAG])).status()
    ).toBe(200);

    const detail = await (
      await request.get(`/api/shifts/${SHIFT.shiftTimesId}/volunteers`, {
        headers: admin(),
      })
    ).json();
    expect(detail.shift.notices).toEqual([
      { html: "<p>Bring a <strong>bike</strong></p>", tag: TAG },
    ]);
    expect(detail.positionList[0].notices).toEqual([
      { html: "<p>Samplers only</p>", tag: POS_TAG },
    ]);

    // GET lists where each notice is tagged
    const list = await (
      await request.get("/api/notices", { headers: admin() })
    ).json();
    const bike = list.find((n: { tag: string }) => n.tag === TAG);
    expect(bike.targets.map((t: { kind: string }) => t.kind).sort()).toEqual([
      "time",
      "type",
    ]);

    // assignment email carries both notices
    expect(
      (
        await request.post(`/api/shifts/${SHIFT.shiftTimesId}/volunteers`, {
          data: JSON.stringify({
            shiftboardId: volunteer.shiftboardId,
            timePositionId: SHIFT.timePositionId,
          }),
          headers: admin(),
        })
      ).status()
    ).toBe(201);
    const body = async () => {
      const [rows] = await getPool().query<RowDataPacket[]>(
        "SELECT body_text FROM op_email_queue WHERE category = 'assignment' AND `to` = ?",
        [volunteer.email]
      );
      return String(rows[0]?.body_text ?? "");
    };
    await expect.poll(body).toContain("Notices:");
    expect(await body()).toContain("Bring a bike");
    expect(await body()).toContain("Samplers only");

    // removing a tag: row history records who removed it (#620)
    expect((await tag("type", SHIFT.shiftNameId, [])).status()).toBe(200);
    const [hist] = await getPool().query<RowDataPacket[]>(
      "SELECT changed_by FROM op_notice_tags FOR SYSTEM_TIME ALL WHERE kind = 'type' AND target_id = ? ORDER BY ROW_END DESC LIMIT 1",
      [SHIFT.shiftNameId]
    );
    expect(Number(hist[0].changed_by)).toBe(ADMIN_VOLUNTEER.shiftboardId);
  });

  test("Shift Detail shows the notice", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/shifts/${SHIFT.shiftTimesId}/volunteers`);
    await expect(page.locator(`[data-notice="${TAG}"]`)).toContainText(
      "Bring a bike"
    );
  });
});
