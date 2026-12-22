import { expect, test } from "@playwright/test";

import {
  makeTestVolunteer,
  FUTURE_SHIFT,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";

// UX-21: a coordinator can find a person, through the right they already have
// (reviews:view), and nobody gains anything.
const VC_ROLE = 2000052;
const coordinator = makeTestVolunteer({
  shiftboardId: 9_008_201,
  playaName: "E2E Coordinator",
});
const sought = makeTestVolunteer({
  shiftboardId: 9_008_202,
  playaName: "E2E Sought Person",
});
const plain = makeTestVolunteer({
  shiftboardId: 9_008_203,
  playaName: "E2E Plain Person",
});

test.describe("Find a person (UX-21)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [coordinator, sought, plain]) {
      await insertVolunteer(v);
      await assignRole(v.shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID);
    }
    await assignRole(coordinator.shiftboardId, VC_ROLE);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      sought.shiftboardId,
      FUTURE_SHIFT.timePositionId
    );
    await getPool().query(
      `UPDATE op_volunteer_shifts SET rating = 4, notes = 'e2e steady'
       WHERE shiftboard_id = ?`,
      [sought.shiftboardId]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a coordinator searches by name and reads shifts and reviews", async ({
    page,
  }) => {
    await signInAs(page, coordinator);
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("link", { name: "Find a person" }).first().click();
    await page.getByRole("combobox", { name: "Name" }).fill("Sought");
    await page.getByRole("option", { name: /E2E Sought Person/ }).click();
    await expect(page.getByText(FUTURE_SHIFT.positionName)).toBeVisible();
    await expect(page.getByText("Exceeds expectations. e2e steady")).toBeVisible();

    // no new right: account, info and the volunteer list stay refused
    for (const path of [
      `/api/volunteers/${sought.shiftboardId}/account`,
      `/api/volunteers/${sought.shiftboardId}/info`,
    ]) {
      expect((await page.request.get(path)).status(), path).toBe(403);
    }
    await page.goto("/volunteers");
    await expect(
      page.getByText(/have permission to view this page/i)
    ).toBeVisible();
  });

  test("a volunteer without the right is refused, page and API", async ({
    page,
  }) => {
    await signInAs(page, plain);
    await page.goto("/find-person");
    await expect(
      page.getByText(/have permission to view this page/i)
    ).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Name" })).toHaveCount(0);
    expect(
      (
        await page.request.get(
          `/api/volunteers/${sought.shiftboardId}/shifts`
        )
      ).status()
    ).toBe(403);
  });
});
