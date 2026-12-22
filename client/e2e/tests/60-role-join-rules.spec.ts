import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #426: the roles-on-join rules screen (the granting itself is covered by
// tests/unit/roleJoinRules.test.ts).
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_426,
  playaName: "E2E Returning",
  worldName: "Re Turning",
  email: "e2e-join@test.local",
  passcode: "4260",
});
const ROLE_ID = 9_000_426;
const ROLE = "E2E Earned Role";
const CATEGORY = "E2E Earned Sampling";
const admin = () => ({
  cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
});
const clear = async () => {
  await getPool().execute("DELETE FROM op_role_join_rule WHERE role_id = ?", [
    ROLE_ID,
  ]);
  await getPool().execute(
    "DELETE FROM op_shift_history WHERE shiftboard_id = ?",
    [volunteer.shiftboardId]
  );
};

test.describe.serial("roles on join rules (#426)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await clear();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertRole(ROLE_ID, ROLE);
    const [rows] = await getPool().query(
      "SELECT MAX(`date`) AS d FROM op_dates"
    );
    const year = new Date((rows as { d: string }[])[0].d).getFullYear();
    for (const id of [1, 2]) {
      await getPool().execute(
        `INSERT INTO op_shift_history
          (source, source_id, burn_year, shiftboard_id, date, start_time,
           shift_category, shift_name, shift_key, checked_in)
        VALUES ('app', ?, ?, ?, '2025-08-25', '2025-08-25 10:00:00', ?, 'E2E', ?, 1)`,
        [
          9_000_426 + id,
          year - 1,
          volunteer.shiftboardId,
          CATEGORY,
          `e2e|${id}`,
        ]
      );
    }
  });

  test.afterAll(async () => {
    await clear();
    await cleanupAllTestData();
    await closePool();
  });

  test("API: super admin only, bad rules refused", async ({ request }) => {
    const post = async (body: object, headers = admin()) =>
      (
        await request.post("/api/role-rules", {
          data: JSON.stringify(body),
          headers,
        })
      ).status();
    const rule = {
      minCount: 2,
      roleId: ROLE_ID,
      shiftCategory: CATEGORY,
      years: 5,
    };
    const headers = {
      cookie: buildSessionCookieHeader(volunteer.shiftboardId),
    };
    expect((await request.get("/api/role-rules", { headers })).status()).toBe(
      403
    );
    expect(await post(rule, headers)).toBe(403);
    expect(await post({ ...rule, roleId: ROLE_SUPER_ADMIN_ID })).toBe(400);
    expect(await post({ ...rule, minCount: 0 })).toBe(400);
    expect(await post({ ...rule, shiftCategory: " " })).toBe(400);
    expect(await post({ ...rule, roleId: 123_456_789 })).toBe(400);
  });

  test("UI: add a rule, see who it matches, delete it", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/role-rules");
    await page.getByRole("combobox", { name: "Role to give" }).click();
    await page.getByRole("option", { name: ROLE }).click();
    await page.getByRole("combobox", { name: "Shift category" }).fill(CATEGORY);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Add rule" }).click();

    const summary = `${ROLE}: 2+ "${CATEGORY}" shifts in 5 years`;
    await page.getByText(summary).click();
    await expect(page.getByText("1 match, 1 without the role")).toBeVisible();
    await expect(page.getByText(volunteer.playaName)).toBeVisible();
    await expect(
      page.getByText("2 shifts. Gets it at first sign-in")
    ).toBeVisible();

    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Delete rule" }).last().click();
    await expect(page.getByText(summary)).toHaveCount(0);
  });
});
