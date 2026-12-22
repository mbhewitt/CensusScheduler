import { test, expect } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// #450: the table filter popover was capped at half the screen, so on a phone
// its contents were cut off, and it could not scroll.
test("the table filter popover fits a phone and scrolls", async ({
  page,
}) => {
  await signInAsBuiltinAdmin(page);

  // the volunteers list, and the shifts list with its long Type filter
  for (const { url, width, height } of [
    { url: "/volunteers", width: 360, height: 740 },
    { url: "/volunteers", width: 390, height: 844 },
    { url: "/volunteers", width: 740, height: 360 },
    { url: "/shifts", width: 360, height: 740 },
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(url);
    await page.getByRole("button", { name: "Filter Table" }).click();

    const paper = page.locator(".MuiPopover-paper");
    await expect(paper.getByText("Reset all filters")).toBeVisible();
    // nothing cut off sideways, the whole popover on screen, scrollable down
    await expect
      .poll(() =>
        paper.evaluate((el) => {
          const box = el.getBoundingClientRect();
          return {
            cut: el.scrollWidth - el.clientWidth,
            onScreen:
              box.left >= 0 &&
              box.right <= window.innerWidth &&
              box.bottom <= window.innerHeight,
            overflowY: getComputedStyle(el).overflowY,
          };
        })
      )
      .toEqual({ cut: 0, onScreen: true, overflowY: "auto" });
    await page.keyboard.press("Escape");
    await expect(paper).toBeHidden();
  }
});
