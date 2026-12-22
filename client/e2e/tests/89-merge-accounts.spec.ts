// #435: two Shiftboard ids, one person. An admin links them; signups, roles and
// past shifts then count for the kept account, and either sign-in reaches it.

import type { Server } from "http";

import { expect, test, type APIRequestContext } from "@playwright/test";
import type { RowDataPacket } from "mysql2/promise";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";
import { oktaCallback, startOktaMock } from "../helpers/okta";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  ADMIN_VOLUNTEER,
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_SUPER_ADMIN_ID,
  signInAs,
} from "../fixtures/test-data";

const person = (n: number, name: string, email: string) =>
  makeTestVolunteer({
    shiftboardId: 9_000_890 + n,
    playaName: name,
    worldName: `E2E World ${Math.ceil(n / 2)}`,
    email,
    passcode: "8900",
  });
const keep = person(1, "E2E Keeper", "e2e-keeper@test.local");
const dup = person(2, "E2E Keeper Old", "e2e-keeper-old@test.local");
// a second pair, merged through the page
const keep2 = person(3, "E2E Uptown", "e2e-uptown@test.local");
const dup2 = person(4, "E2E Uptown Old", "e2e-uptown-old@test.local");
const ROLE = 9_000_895;

const api = (
  request: APIRequestContext,
  as: number,
  body?: { primaryId: number; secondaryId: number }
) => {
  const headers = { cookie: buildSessionCookieHeader(as) };
  return body
    ? request.post("/api/merge-accounts", {
        data: JSON.stringify(body),
        headers,
      })
    : request.get("/api/merge-accounts", { headers });
};

const addHistory = (id: number, year: number) =>
  getPool().execute(
    `INSERT INTO op_shift_history
       (source, source_id, burn_year, shiftboard_id, date, start_time,
        shift_name, shift_key, department, csp, checked_in)
     VALUES ('legacy', ?, ?, ?, ?, ?, 'E2E Old Shift', ?, 'Sampling', 1, true)`,
    [id, year, id, `${year}-08-30`, `${year}-08-30 10:00`, `e2e-${id}`]
  );

const rows = async (sql: string, ...params: number[]) => {
  const [result] = await getPool().query<RowDataPacket[]>(sql, params);
  return result;
};

const wipe = async () => {
  const db = getPool();
  await db.execute(
    "DELETE FROM op_volunteer_aliases WHERE primary_shiftboard_id >= 9000000"
  );
  await db.execute(
    "DELETE FROM op_shift_history WHERE shiftboard_id >= 9000000"
  );
  await cleanupAllTestData();
};

test.describe("merging two accounts (#435)", () => {
  let okta: Server;

  test.beforeAll(async () => {
    await wipe();
    for (const v of [ADMIN_VOLUNTEER, keep, dup, keep2, dup2]) {
      await insertVolunteer(v);
    }
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    // signed the behavioral standards, or every page redirects there
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, 1_000_012);
    await insertRole(ROLE, "E2E Merge Role");
    await assignRole(dup.shiftboardId, ROLE);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(dup.shiftboardId, FUTURE_SHIFT.timePositionId);
    await addHistory(keep.shiftboardId, 2024);
    await addHistory(dup.shiftboardId, 2023);
    okta = await startOktaMock();
  });

  test.afterAll(async () => {
    okta.close();
    await wipe();
    await closePool();
  });

  test("only admins", async ({ request }) => {
    expect((await request.get("/api/merge-accounts")).status()).toBe(401);
    expect((await api(request, keep.shiftboardId)).status()).toBe(403);
    const res = await api(request, keep.shiftboardId, {
      primaryId: keep.shiftboardId,
      secondaryId: dup.shiftboardId,
    });
    expect(res.status()).toBe(403);
  });

  test("lists likely duplicates and merges on request", async ({ request }) => {
    const admin = ADMIN_VOLUNTEER.shiftboardId;
    const { suspects } = await (await api(request, admin)).json();
    const ids = suspects.map((s: { accounts: { shiftboardId: number }[] }) =>
      s.accounts.map((a) => a.shiftboardId)
    );
    expect(ids).toContainEqual([keep.shiftboardId, dup.shiftboardId]);

    const merge = {
      primaryId: keep.shiftboardId,
      secondaryId: dup.shiftboardId,
    };
    expect((await api(request, admin, merge)).status()).toBe(200);

    expect(
      await rows(
        "SELECT shiftboard_id FROM op_volunteer_shifts WHERE time_position_id = ? AND remove_shift = false",
        FUTURE_SHIFT.timePositionId
      )
    ).toEqual([{ shiftboard_id: keep.shiftboardId }]);
    expect(
      await rows(
        "SELECT shiftboard_id FROM op_volunteer_roles WHERE role_id = ? AND remove_role = false",
        ROLE
      )
    ).toEqual([{ shiftboard_id: keep.shiftboardId }]);

    // the record keeps the old id and is read as the kept account
    const stats = await request.get(
      `/api/volunteers/${keep.shiftboardId}/stats`,
      { headers: { cookie: buildSessionCookieHeader(keep.shiftboardId) } }
    );
    expect(await stats.json()).toMatchObject({ firstYear: 2023, shifts: 2 });

    const again = await api(request, admin, merge);
    expect(again.status()).toBe(400);
    expect((await again.json()).message).toContain("already been merged");
  });

  test("the old sign-in reaches the kept account", async ({ request }) => {
    const res = await oktaCallback(request, {
      sub: "e2e-okta-merged",
      email: dup.email,
      given_name: "Someone Else",
    });
    const location = new URL(res.headers().location, "http://x");
    expect(
      JSON.parse(location.searchParams.get("data") ?? "{}").shiftboardId
    ).toBe(keep.shiftboardId);
    // and does not overwrite that account's profile
    expect(
      await rows(
        "SELECT playa_name, email FROM op_volunteers WHERE shiftboard_id = ?",
        keep.shiftboardId
      )
    ).toEqual([{ email: keep.email, playa_name: keep.playaName }]);
  });

  test("an admin compares and merges on the page", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/merge-accounts");
    await page
      .getByRole("listitem")
      .filter({ hasText: `${dup2.shiftboardId}` })
      .getByRole("button", { name: "Compare" })
      .click();
    await expect(page.getByRole("heading", { name: "Keep" })).toBeVisible();
    await page.getByRole("button", { exact: true, name: "Merge" }).click();
    await page.getByRole("button", { name: "Merge accounts" }).click();
    await expect(page.getByText("Accounts merged")).toBeVisible();
    await expect(
      page.getByText(
        `${dup2.shiftboardId} into ${keep2.playaName} (${keep2.shiftboardId})`
      )
    ).toBeVisible();
  });
});
