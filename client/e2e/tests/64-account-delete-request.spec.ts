import { expect, type Page, test } from "@playwright/test";

import {
  fillVolunteerAutocomplete,
  makeTestVolunteer,
} from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";
import { buildSessionCookieHeader } from "../helpers/session";

// #209: a volunteer asks for their account to be deleted, an Admin does it.
const volunteer = makeTestVolunteer({
  passcode: "6401",
  playaName: "E2E Please Delete",
  shiftboardId: 9_064_201,
});
const other = makeTestVolunteer({
  passcode: "6402",
  playaName: "E2E Bystander",
  shiftboardId: 9_064_202,
});
const admin = makeTestVolunteer({
  passcode: "6403",
  playaName: "E2E Deleting Admin",
  shiftboardId: 9_064_203,
});

const BEHAVIORAL_STANDARDS = 1000012;
const url = `/api/volunteers/${volunteer.shiftboardId}/account-deletion`;
// a text body, as the app's own fetcher sends it
const as = (id: number) => ({
  "content-type": "text/plain",
  cookie: buildSessionCookieHeader(id),
});

const signIn = async (page: Page, who: typeof volunteer) => {
  await provisionTabletDevice(page.context());
  await page.goto("/sign-in");
  await fillVolunteerAutocomplete(page, who.playaName);
  await page.locator('input[name="passcode"]').fill(who.passcode);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/sign-in/, { timeout: 20_000 });
};

const count = async (sql: string, id: number) => {
  const [rows] = await getPool().execute(sql, [id]);
  return (rows as unknown[]).length;
};

test.describe("delete an account on request (#209)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [volunteer, other, admin]) {
      await insertVolunteer(v);
      await getPool().execute(
        "INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES (?, ?, 1)",
        [v.shiftboardId, BEHAVIORAL_STANDARDS]
      );
    }
    await getPool().execute(
      "INSERT INTO op_volunteer_roles (shiftboard_id, role_id, add_role) VALUES (?, 1, 1)",
      [admin.shiftboardId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("who may do what", async ({ request }) => {
    const erase = { data: JSON.stringify({ confirm: "DELETE" }) };
    // signed out, and another volunteer
    expect((await request.get(url)).status()).toBe(401);
    for (const method of ["GET", "POST", "DELETE", "PATCH"]) {
      const res = await request.fetch(url, {
        ...erase,
        headers: as(other.shiftboardId),
        method,
      });
      expect(res.status(), method).toBe(403);
    }
    // the volunteer can't carry it out, nor an Admin ask for them
    expect(
      (
        await request.patch(url, {
          ...erase,
          headers: as(volunteer.shiftboardId),
        })
      ).status()
    ).toBe(403);
    const admins = as(admin.shiftboardId);
    expect((await request.post(url, { headers: admins })).status()).toBe(403);
    // nothing to carry out until it is asked for
    expect(
      (await request.patch(url, { ...erase, headers: admins })).status()
    ).toBe(409);
    // an Admin's own account can't be erased
    const own = `/api/volunteers/${admin.shiftboardId}/account-deletion`;
    expect((await request.post(own, { headers: admins })).status()).toBe(200);
    expect(
      (await request.patch(own, { ...erase, headers: admins })).status()
    ).toBe(409);
    expect((await request.delete(own, { headers: admins })).status()).toBe(200);
  });

  test("the volunteer asks, and can withdraw", async ({ page }) => {
    await signIn(page, volunteer);
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "My profile" }).click();
    const ask = page.getByRole("button", { name: "Ask to delete my account" });
    await ask.click();
    await page.getByRole("button", { name: "Withdraw request" }).click();
    await ask.click();
    await expect(page.getByText(/You asked on .+ to be deleted/)).toBeVisible();
  });

  test("an Admin confirms; the account is gone", async ({ page, request }) => {
    await signIn(page, admin);
    await page.goto("/volunteers");
    await page
      .getByRole("alert")
      .getByRole("link", { name: volunteer.playaName })
      .click();
    await page.getByRole("button", { name: "Delete account" }).click();
    const confirm = page.getByRole("button", { name: "Delete permanently" });
    await expect(confirm).toBeDisabled();
    await page.getByLabel("Type DELETE to confirm").fill("DELETE");
    await confirm.click();
    await expect(page.getByText("The account was deleted")).toBeVisible();

    expect(
      await count(
        "SELECT 1 FROM op_volunteers WHERE shiftboard_id = ?",
        volunteer.shiftboardId
      )
    ).toBe(0);
    // their old session is no session
    expect(
      (
        await request.get(url, { headers: as(volunteer.shiftboardId) })
      ).status()
    ).toBe(401);
  });
});
