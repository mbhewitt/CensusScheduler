import { expect, request, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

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
import { buildSessionCookieHeader } from "../helpers/session";
import {
  FUTURE_SHIFT,
  makeTestVolunteer,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";

// #605: switch position within a shift you hold. Every gate of a normal
// sign-up and removal applies, on the server, in one transaction.
const GATE_ROLE_ID = 9_000_590;
const volunteer = makeTestVolunteer({ shiftboardId: 9_000_591 });
const other = makeTestVolunteer({ shiftboardId: 9_000_592 });
const SHIFT = FUTURE_SHIFT;
const slot = {
  plain: SHIFT.timePositionId,
  critical: 9_000_593,
  gated: 9_000_594,
  full: 9_000_595,
};
const types = { critical: 9_000_596, gated: 9_000_597, full: 9_000_598 };

const as = (shiftboardId: number) =>
  request.newContext({
    baseURL: "http://localhost:3000",
    extraHTTPHeaders: { Cookie: buildSessionCookieHeader(shiftboardId) },
  });

const held = async (shiftboardId: number) => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    `SELECT time_position_id AS id FROM op_volunteer_shifts
     WHERE shiftboard_id = ? AND NOT remove_shift ORDER BY time_position_id`,
    [shiftboardId]
  );
  return rows.map((row) => row.id);
};

const move = async (
  actor: number,
  from: number,
  to: number,
  extra: object = {}
) => {
  const api = await as(actor);
  return api.post(`/api/shifts/${SHIFT.shiftTimesId}/volunteers`, {
    data: JSON.stringify({
      replaceTimePositionId: from,
      shiftboardId: volunteer.shiftboardId,
      timePositionId: to,
      ...extra,
    }),
  });
};

test.describe("Position switch (#605)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const db = getPool();
    for (const v of [volunteer, other]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await insertRole(GATE_ROLE_ID, "E2E Switch Keeper");
    await insertFullShift(SHIFT);
    await db.query(
      `INSERT INTO op_position_type (position_type_id, position, critical, role_id, create_position)
       VALUES (?, 'E2E Switch Critical', 1, NULL, 1),
              (?, 'E2E Switch Gated', 0, ?, 1),
              (?, 'E2E Switch Full', 0, NULL, 1)`,
      [types.critical, types.gated, GATE_ROLE_ID, types.full]
    );
    await db.query(
      `INSERT INTO op_shift_time_position (time_position_id, shift_times_id, position_type_id, slots, remove_time_position, add_time_position)
       VALUES (?, ?, ?, 2, 0, 1), (?, ?, ?, 2, 0, 1), (?, ?, ?, 1, 0, 1)`,
      [
        slot.critical,
        SHIFT.shiftTimesId,
        types.critical,
        slot.gated,
        SHIFT.shiftTimesId,
        types.gated,
        slot.full,
        SHIFT.shiftTimesId,
        types.full,
      ]
    );
    await insertVolunteerShift(other.shiftboardId, slot.full);
  });

  test.beforeEach(async () => {
    await getPool().query(
      "DELETE FROM op_volunteer_shifts WHERE shiftboard_id = ?",
      [volunteer.shiftboardId]
    );
    await insertVolunteerShift(volunteer.shiftboardId, slot.plain);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a refused switch changes nothing", async () => {
    for (const [to, code] of [
      [slot.gated, "role-required"],
      [slot.full, "full"],
    ] as const) {
      const res = await move(volunteer.shiftboardId, slot.plain, to);
      expect(res.status()).toBe(403);
      expect((await res.json()).blockers[0].code).toBe(code);
      expect(await held(volunteer.shiftboardId)).toEqual([slot.plain]);
    }
    // nothing to switch from
    const res = await move(volunteer.shiftboardId, slot.critical, slot.gated);
    expect((await res.json()).blockers[0].code).toBe("not-held");
    // and nobody moves someone else without a grant
    const stranger = await move(other.shiftboardId, slot.plain, slot.critical);
    expect(stranger.status()).toBe(403);
    expect(await held(volunteer.shiftboardId)).toEqual([slot.plain]);
  });

  test("switches in one step; leaving a critical position needs a yes", async () => {
    // the old position doesn't count as a time conflict
    const there = await move(volunteer.shiftboardId, slot.plain, slot.critical);
    expect(there.status()).toBe(201);
    expect(await held(volunteer.shiftboardId)).toEqual([slot.critical]);

    const unasked = await move(
      volunteer.shiftboardId,
      slot.critical,
      slot.plain
    );
    expect(unasked.status()).toBe(409);
    expect(await held(volunteer.shiftboardId)).toEqual([slot.critical]);

    const back = await move(volunteer.shiftboardId, slot.critical, slot.plain, {
      acknowledgeCritical: true,
    });
    expect(back.status()).toBe(201);
    expect(await held(volunteer.shiftboardId)).toEqual([slot.plain]);
  });

  test("Change position on the shift page", async ({ page }) => {
    test.slow();
    await signInAs(page, volunteer);
    await page.goto(`/shifts/${SHIFT.shiftTimesId}/volunteers`);
    await page
      .getByRole("button", { name: "Change position", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("E2E Future Position");
    await dialog.getByRole("combobox", { name: "Position" }).click();
    // only positions they aren't on
    await expect(
      page.getByRole("option", { name: /E2E Future Position/ })
    ).toHaveCount(0);
    await page.getByRole("option", { name: /E2E Switch Critical/ }).click();
    await dialog.getByRole("button", { name: "Change position" }).click();
    await expect(dialog).toBeHidden();
    expect(await held(volunteer.shiftboardId)).toEqual([slot.critical]);
    // the roster has caught up
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: "E2E Switch Critical" })
        .filter({ hasText: volunteer.playaName })
    ).toBeVisible();

    // leaving the critical one asks first
    await page
      .getByRole("button", { name: "Change position", exact: true })
      .click();
    await expect(
      dialog.getByRole("button", { name: "Change position" })
    ).toBeDisabled();
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /E2E Future Position/ }).click();
    await dialog.getByRole("button", { name: "Change position" }).click();
    await expect(dialog).toBeHidden();
    expect(await held(volunteer.shiftboardId)).toEqual([slot.plain]);
  });
});
