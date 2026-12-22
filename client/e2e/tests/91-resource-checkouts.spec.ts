// #702 (variant b): handing a resource to one person and getting it back.

import { expect, test } from "@playwright/test";

import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertVolunteer,
} from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";
import {
  ADMIN_VOLUNTEER,
  ROLE_SUPER_ADMIN_ID,
  SHIFT_VOLUNTEER,
  signInAs,
} from "../fixtures/test-data";

const wipe = async () => {
  const db = getPool();
  await db.execute("DELETE FROM op_resource_checkouts");
  await db.execute("DELETE FROM op_resources WHERE name LIKE 'E2E %'");
  await cleanupAllTestData();
};

test.describe("resource check-out (#702)", () => {
  test.beforeAll(async () => {
    await wipe();
    await insertVolunteer(ADMIN_VOLUNTEER);
    await insertVolunteer(SHIFT_VOLUNTEER);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    // signed the behavioral standards, or every page redirects there
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, 1_000_012);
  });

  test.afterAll(async () => {
    await wipe();
    await closePool();
  });

  test("goes out to a person and comes back", async ({ page, request }) => {
    const admin = {
      cookie: buildSessionCookieHeader(ADMIN_VOLUNTEER.shiftboardId),
    };
    const made = await request.post("/api/resources", {
      data: JSON.stringify({ name: "E2E Radio", quantity: 2, type: "radio" }),
      headers: admin,
    });
    const { id } = await made.json();
    const url = `/api/resources/${id}/checkouts`;
    const body = JSON.stringify({
      quantity: 1,
      shiftboardId: SHIFT_VOLUNTEER.shiftboardId,
    });
    // only Admins hand things out
    expect(
      (
        await request.post(url, {
          data: body,
          headers: {
            cookie: buildSessionCookieHeader(SHIFT_VOLUNTEER.shiftboardId),
          },
        })
      ).status()
    ).toBe(403);

    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto("/resources");
    await page.getByRole("button", { exact: true, name: "Check out" }).click();
    const dialog = page.getByRole("dialog");
    await dialog
      .getByRole("combobox", { name: "Volunteer" })
      .fill(SHIFT_VOLUNTEER.playaName);
    await page.getByRole("option", { name: SHIFT_VOLUNTEER.playaName }).click();
    await dialog.getByRole("button", { name: "Check out" }).click();
    await expect(
      page.getByText(`${SHIFT_VOLUNTEER.playaName}, out since`)
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: `Returned by ${SHIFT_VOLUNTEER.playaName}`,
      })
      .click();
    await expect(
      page.getByText(`${SHIFT_VOLUNTEER.playaName}, out since`)
    ).toHaveCount(0);
    // the loan stays on record
    const [rows] = await getPool().query(
      "SELECT returned_at FROM op_resource_checkouts WHERE resource_id = ?",
      [id]
    );
    expect(rows).toEqual([{ returned_at: expect.any(Date) }]);
  });
});
