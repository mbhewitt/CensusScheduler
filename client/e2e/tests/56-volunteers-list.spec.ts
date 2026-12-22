import { test, expect } from "@playwright/test";

import { cleanupAllTestData, closePool, getPool } from "../helpers/db";
import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// #636: the Volunteers list shows everyone on one page, search is always open,
// and it survives opening a volunteer and coming back.
const BASE = 9_005_600;
const FILLER = 105; // more than the old 100 rows per page
const LAST = "E2E Zz Last";

test.describe("Volunteers list", () => {
  test.beforeAll(async () => {
    await cleanupAllTestData();
    const names = Array.from(
      { length: FILLER },
      (_, i) => `E2E List ${String(i).padStart(3, "0")}`
    ).concat(LAST);
    await getPool().query(
      `INSERT INTO op_volunteers
         (shiftboard_id, playa_name, world_name, passcode, create_volunteer)
       VALUES ?`,
      [names.map((name, i) => [BASE + i, name, `World ${i}`, "1234", 1])]
    );
  });

  test.afterAll(async () => {
    await cleanupAllTestData();
    await closePool();
  });

  test("everyone is on one page and the search survives going back", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/volunteers");

    // the last name alphabetically used to be on page 2
    await expect(page.getByText(LAST)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Rows per page")).toHaveCount(0);

    // open without a click, and without stealing focus (phone keyboards)
    const search = page.getByRole("searchbox", { name: "Search" });
    await expect(search).toBeVisible();
    await expect(search).not.toBeFocused();

    await search.fill("Zz Last");
    await expect(page.getByText("E2E List 000")).toHaveCount(0);

    await page.getByText(LAST).click();
    await page.waitForURL(`**/volunteers/${BASE + FILLER}/info`);
    await page.goBack();

    await expect(search).toHaveValue("Zz Last");
    await expect(page.getByText(LAST)).toBeVisible();
    await expect(page.getByText("E2E List 000")).toHaveCount(0);

    // clearing the search brings everyone back
    await search.fill("");
    await expect(page.getByText("E2E List 000")).toBeVisible();

    // the only filter left is "notes recorded"; there is no Notes column
    await expect(
      page.getByRole("columnheader", { name: "Notes" })
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Filter Table" }).click();
    const filters = page.locator('[class*="MUIDataTableFilter-root"]');
    await expect(filters.getByText("Recorded")).toBeVisible();
    await expect(filters.getByText("One or more")).toHaveCount(0);
    await page.keyboard.press("Escape");

    // a phone gets a two-line row, and it is a real link
    await page.setViewportSize({ width: 390, height: 844 });
    const row = page.getByRole("link", { name: new RegExp(LAST) });
    await expect(row).toContainText("CSP 0");
    expect((await row.boundingBox())!.height).toBeLessThan(120);
    await row.click();
    await page.waitForURL(`**/volunteers/${BASE + FILLER}/info`);
  });
});
