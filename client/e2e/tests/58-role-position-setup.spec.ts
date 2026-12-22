import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  ROLE_ADMIN_ID,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
  publishDrafts,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  insertRole,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #597: "shown on account pages" and "offered in position setup" are separate.
const volunteer = makeTestVolunteer({
  shiftboardId: 9_000_597,
  playaName: "E2E RoleHolder",
  worldName: "Role Holder",
  email: "e2e-rolesplit@test.local",
  passcode: "5970",
});
const ROLE_ID = 9_000_597;
const ROLE = "E2E Split Role";
const as = (id: number) => ({ cookie: buildSessionCookieHeader(id) });
const admin = () => as(ADMIN_VOLUNTEER.shiftboardId);

test.describe.serial("role display vs position setup (#597)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertVolunteer(volunteer);
    await insertVolunteer(ADMIN_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_ADMIN_ID);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertRole(ROLE_ID, ROLE);
    await assignRole(volunteer.shiftboardId, ROLE_ID);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("API: each flag changes only its own list", async ({ request }) => {
    const set = async (
      flag: "display" | "position-setup",
      checked: boolean,
      headers = admin()
    ) =>
      (
        await request.patch(`/api/roles/${ROLE_ID}/${flag}`, {
          data: JSON.stringify({ checked }),
          headers,
        })
      ).status();
    const inPicker = async () =>
      (
        await (
          await request.get("/api/shifts/positions/defaults", {
            headers: admin(),
          })
        ).json()
      ).roleList.some((r: { id: number }) => r.id === ROLE_ID);
    const onAccount = async () =>
      (
        await (
          await request.get(
            `/api/volunteers/${volunteer.shiftboardId}/account`,
            { headers: admin() }
          )
        ).json()
      ).roleList.some((r: { id: number }) => r.id === ROLE_ID);

    expect([await onAccount(), await inPicker()]).toEqual([true, true]);
    expect(await set("position-setup", false)).toBe(200);
    expect([await onAccount(), await inPicker()]).toEqual([true, false]);
    expect(await set("position-setup", true)).toBe(200);
    expect(await set("display", false)).toBe(200);
    expect([await onAccount(), await inPicker()]).toEqual([false, true]);

    expect(await set("position-setup", false, as(volunteer.shiftboardId))).toBe(
      403
    );
    expect(
      (
        await request.patch(`/api/roles/${ROLE_ADMIN_ID}/position-setup`, {
          data: JSON.stringify({ checked: false }),
          headers: admin(),
        })
      ).status()
    ).toBe(403);
  });

  test("UI: the Roles page has both switches", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/roles");
    const row = () => page.getByRole("row").filter({ hasText: ROLE });
    const picker = () =>
      row().getByRole("switch", { name: `${ROLE} position setup` });
    await expect(picker()).toBeChecked();
    await expect(
      row().getByRole("switch", { name: `${ROLE} display` })
    ).not.toBeChecked();
    await picker().click();
    await expect(page.getByText(/saved as a draft/i)).toBeVisible();
    await publishDrafts(page);
    await page.reload();
    await expect(picker()).not.toBeChecked();
  });
});
