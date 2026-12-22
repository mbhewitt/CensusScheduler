import { expect, test } from "@playwright/test";

import {
  ADMIN_VOLUNTEER,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  FUTURE_SHIFT,
  ROLE_SUPER_ADMIN_ID,
  makeTestVolunteer,
  signInAs,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertRole,
  insertVolunteer,
} from "../helpers/db";

// #807 section 4: position first, then the people who hold its role on top.
const ROLE = 9_000_830;
const holder = makeTestVolunteer({
  shiftboardId: 9_000_831,
  playaName: "E2E Zed Holder",
  worldName: "Hold Er",
  email: "e2e-holder@test.local",
  passcode: "8310",
});
const other = makeTestVolunteer({
  shiftboardId: 9_000_832,
  playaName: "E2E Abe Other",
  worldName: "Oth Er",
  email: "e2e-other@test.local",
  passcode: "8320",
});

test.describe.serial("Role holders first in the add dialog (#807)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    for (const v of [holder, other, ADMIN_VOLUNTEER]) await insertVolunteer(v);
    await assignRole(ADMIN_VOLUNTEER.shiftboardId, ROLE_SUPER_ADMIN_ID);
    await assignRole(
      ADMIN_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertRole(ROLE, "E2E Picker Role");
    await assignRole(holder.shiftboardId, ROLE);
    await insertFullShift(FUTURE_SHIFT);
    await getPool().execute(
      "UPDATE op_position_type SET role_id = ? WHERE position_type_id = ?",
      [ROLE, FUTURE_SHIFT.positionTypeId]
    );
  });

  test.afterAll(async () => {
    await getPool().execute(
      "UPDATE op_position_type SET role_id = NULL WHERE position_type_id = ?",
      [FUTURE_SHIFT.positionTypeId]
    );
    await cleanupAllTestData();
    await closePool();
  });

  test("position chosen first groups the volunteers", async ({ page }) => {
    await signInAs(page, ADMIN_VOLUNTEER);
    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    await page.getByRole("button", { name: "Add volunteer" }).click();
    const dialog = page.getByRole("dialog");
    const volunteer = dialog.getByRole("combobox", { name: "Volunteer" });
    await volunteer.fill("");

    await dialog.getByRole("combobox", { name: "Position" }).click();
    await page.getByRole("option", { name: /E2E Future Position/ }).click();

    await volunteer.click();
    await volunteer.fill("E2E");
    const list = page.getByRole("listbox");
    await expect(list.getByText("Has the role")).toBeVisible();
    await expect(list.getByText("Everyone else")).toBeVisible();
    // the holder leads the list although the name sorts last
    await expect(list.getByRole("option").first()).toContainText(
      "E2E Zed Holder"
    );
  });
});
