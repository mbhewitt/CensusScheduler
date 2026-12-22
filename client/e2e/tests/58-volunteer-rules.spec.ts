import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  ROLE_ADMIN_ID,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #852: what these screens don't show or allow, the API doesn't either.
const viewer = makeTestVolunteer({ shiftboardId: 9_058_001 });
const other = makeTestVolunteer({ shiftboardId: 9_058_002 });
const admin = makeTestVolunteer({ shiftboardId: 9_058_003 });
const PHOTO = 9_058_100;

const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });

test.describe("volunteer-facing rules on the server (#852)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [viewer, other, admin]) await insertVolunteer(v);
    await assignRole(other.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(admin.shiftboardId, ROLE_ADMIN_ID);
  });

  test.afterAll(async () => {
    await getPool().query("DELETE FROM op_photos WHERE id = ?", [PHOTO]);
    await getPool().query("DELETE FROM op_messages WHERE name = 'E2E Blank'");
    await cleanupAllTestData();
    await closePool();
  });

  test("other people's roles stay with Admins", async ({ request }) => {
    const rolesOfOther = async (viewerId: number) => {
      const res = await request.get("/api/volunteers/dropdown", {
        headers: as(viewerId),
      });
      const list: { roleList: { id: number }[]; shiftboardId: number }[] =
        await res.json();
      return list
        .find((v) => v.shiftboardId === other.shiftboardId)!
        .roleList.map(({ id }) => id);
    };
    // no position asks for Behavioral Standards, so only an Admin sees it
    expect(await rolesOfOther(viewer.shiftboardId)).toEqual([]);
    expect(await rolesOfOther(admin.shiftboardId)).toEqual([
      ROLE_BEHAVIORAL_STANDARDS_ID,
    ]);
  });

  test("a pending photo removal request isn't overwritten", async ({
    request,
  }) => {
    await getPool().query(
      `INSERT INTO op_photos (id, shiftboard_id, year, file_ref, original_ref, visible, sha256, width, height, consent_at)
       VALUES (?, ?, 2025, 'e2e-none', 'e2e-none', 1, ?, 1, 1, NOW())`,
      [PHOTO, other.shiftboardId, "0".repeat(64)]
    );
    const ask = (who: number, note: string) =>
      request.patch(`/api/photos/${PHOTO}`, {
        data: { removal: { note } },
        headers: as(who),
      });
    expect((await ask(other.shiftboardId, "mine")).status()).toBe(200);
    expect((await ask(viewer.shiftboardId, "theirs")).status()).toBe(403);
    const [[row]] = (await getPool().query(
      "SELECT removal_note FROM op_photos WHERE id = ?",
      [PHOTO]
    )) as unknown as [{ removal_note: string }[]];
    expect(row.removal_note).toBe("mine");
  });

  test("a blank contact message is refused", async ({ request }) => {
    const send = (message: string) =>
      request.post("/api/contact", {
        data: JSON.stringify({
          email: "e2e-blank@test.local",
          isReplyWanted: false,
          message,
          name: "E2E Blank",
          to: "Send me a reminder",
        }),
      });
    expect((await send("   ")).status()).toBe(400);
    expect((await send("hello")).status()).toBe(201);
  });
});
