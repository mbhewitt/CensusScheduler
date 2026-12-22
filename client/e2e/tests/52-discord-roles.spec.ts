import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  makeTestVolunteer,
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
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

// #414: the app is the source of truth for Discord roles. Admins flag roles
// on the Roles page; the sync bot reads the flagged roles and linked people.
const CRON = {
  authorization: `Bearer ${process.env.CRON_SECRET ?? "e2e-cron-secret-not-for-prod"}`,
};
const ROLE_CORE_CREW_ID = 13184; // built-in: still flaggable
const ROLE_FORM_EDITOR_ID = 2000044;
const linkedNoRoles = makeTestVolunteer({
  shiftboardId: 9_000_414,
  playaName: "E2E Discord Plain",
  worldName: "Discord Plain",
  email: "e2e-discord-plain@test.local",
  passcode: "4141",
});

test.describe("Discord role sync feed (#414)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [ADMIN_VOLUNTEER, SHIFT_VOLUNTEER, linkedNoRoles])
      await insertVolunteer(v);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_FORM_EDITOR_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    await assignRole(SHIFT_VOLUNTEER.shiftboardId, ROLE_CORE_CREW_ID);
    await assignRole(SHIFT_VOLUNTEER.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    const db = getPool();
    await db.execute(
      "UPDATE op_volunteers SET discord_user_id = ? WHERE shiftboard_id = ?",
      ["414000000000000001", SHIFT_VOLUNTEER.shiftboardId]
    );
    await db.execute(
      "UPDATE op_volunteers SET discord_user_id = ? WHERE shiftboard_id = ?",
      ["414000000000000002", linkedNoRoles.shiftboardId]
    );
  });
  test.afterAll(async () => {
    await getPool().execute(
      "UPDATE op_roles SET discord = false WHERE role_id = ?",
      [ROLE_CORE_CREW_ID]
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("an admin flags a role; the bot sees who holds it", async ({
    request,
  }) => {
    expect(
      (await request.post("/api/cron/discord-roles")).status(),
      "no secret"
    ).toBe(401);
    // only admins flag roles (a draft-guarded setup edit, published here)
    expect(
      (
        await request.patch(`/api/roles/${ROLE_CORE_CREW_ID}/discord`, {
          data: JSON.stringify({ checked: true }),
          headers: {
            cookie: buildSessionCookieHeader(SHIFT_VOLUNTEER.shiftboardId),
          },
        })
      ).status()
    ).toBe(403);
    expect(
      (
        await request.patch(`/api/roles/${ROLE_CORE_CREW_ID}/discord`, {
          data: JSON.stringify({ checked: true }),
          headers: {
            cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
            "x-census-publish": "1",
          },
        })
      ).status()
    ).toBe(200);

    const res = await request.post("/api/cron/discord-roles", {
      headers: CRON,
    });
    expect(res.status()).toBe(200);
    const { members, roles } = await res.json();
    expect(roles).toContainEqual({ id: ROLE_CORE_CREW_ID, name: "Core Crew" });
    const byId = Object.fromEntries(
      members.map((m: { discordUserId: string }) => [m.discordUserId, m])
    );
    expect(byId["414000000000000001"]).toEqual({
      discordUserId: "414000000000000001",
      playaName: SHIFT_VOLUNTEER.playaName,
      roleIds: [ROLE_CORE_CREW_ID],
    });
    // linked, no flagged roles: listed with none, so the bot can remove them
    expect(byId["414000000000000002"].roleIds).toEqual([]);
    // the unlinked admin is not in the feed
    expect(
      members.some(
        (m: { playaName: string }) => m.playaName === ADMIN_VOLUNTEER.playaName
      )
    ).toBe(false);
  });
});
