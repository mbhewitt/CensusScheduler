import { expect, test } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// #544: a page that shows "CSP" also says what it stands for.
test.describe("acronyms (#544)", () => {
  test("the pages with a CSP column spell it out", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    for (const path of [
      "/shifts",
      "/volunteers",
      "/shifts/3/volunteers",
    ]) {
      await page.goto(path);
      await expect(
        page.getByText("Census Shift Points (CSP) measure shift work.")
      ).toBeVisible();
    }
  });
});
