import { expect, test } from "@playwright/test";

import { FUTURE_SHIFT, signInAsBuiltinAdmin } from "../fixtures/test-data";
import {
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
} from "../helpers/db";

// UX-42: the compact preview of the shift type editor lists each time as one
// row and saves the same shift type; the normal editor is unchanged.
const url = `/shifts/types/update/${FUTURE_SHIFT.shiftNameId}`;

test.describe("Shift type editor, compact preview (UX-42)", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    await insertFullShift(FUTURE_SHIFT);
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("a time is one row that opens, and editing still works", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);

    // the current editor has no preview rows
    await page.goto(url);
    await expect(page.getByLabel("Day")).toBeVisible();
    await expect(page.getByRole("button", { name: /1 positions/ })).toHaveCount(
      0
    );

    await page.goto(`${url}?preview=compact`);
    await expect(page.getByLabel("Day")).toHaveCount(0);
    // Save is on screen without scrolling to the end
    await expect(
      page.getByRole("button", { name: "Update shift type" })
    ).toBeInViewport();

    const row = page.getByRole("button", { name: /1 positions/ });
    await row.click();
    await expect(
      page.getByRole("cell", { name: FUTURE_SHIFT.positionName })
    ).toBeVisible();
    await page.getByRole("button", { name: "Edit time" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("saving from the preview keeps the times", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`${url}?preview=compact`);
    await expect(
      page.getByRole("button", { name: /1 positions/ })
    ).toBeVisible();
    await page.getByRole("button", { name: "Update shift type" }).click();
    await page.waitForURL(/\/shifts\/types$/);
    const [rows] = await getPool().query(
      `SELECT COUNT(*) AS n FROM op_shift_times
       WHERE shift_name_id = ? AND remove_shift_time = 0`,
      [FUTURE_SHIFT.shiftNameId]
    );
    expect(rows).toEqual([{ n: 1 }]);
  });
});
