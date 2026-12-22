import { test, expect } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// #985: the admin footer was wider than a phone, so every page an admin opened
// panned sideways and dialog buttons ended up off screen.
test("admin pages and dialogs fit a phone", async ({ page }) => {
  await signInAsBuiltinAdmin(page);

  for (const { width, height } of [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/shifts/categories");
    const create = page.getByRole("button", { name: "Create shift category" });
    await expect(create).toBeVisible();
    // the footer is what was too wide; its last column must be in the page
    await expect(page.getByText("Admin setup").last()).toBeAttached();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.clientWidth
        )
      )
      .toBe(0);

    await create.click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button").last();
    await expect(confirm).toBeVisible();
    // wait out the grow transition before measuring
    await expect
      .poll(async () => {
        const box = await confirm.boundingBox();
        return box ? Math.round(box.x + box.width) : Infinity;
      })
      .toBeLessThanOrEqual(width);
  }
});
