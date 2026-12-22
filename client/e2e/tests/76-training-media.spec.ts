import { expect, test } from "@playwright/test";

// The media Hive had: 8 audio clips, 6 videos and 8 picture questions.
// CI checks out Git LFS pointers, so this checks sources, not decoding.
test.describe("training media", () => {
  test("every audio clip has a player with a source that loads", async ({
    page,
    request,
  }) => {
    await page.goto("/training/random-sampling");
    const players = page.locator("audio[src]");
    await expect(players).toHaveCount(8);
    for (const src of await players.evaluateAll((all) =>
      all.map((a) => a.getAttribute("src")!)
    )) {
      expect((await request.get(src)).status(), src).toBe(200);
    }
  });

  test("videos are links that say they need internet, never iframes", async ({
    page,
  }) => {
    const videos = { "data-entry": 0, outreach: 3, "random-sampling": 2, welcome: 1 };
    for (const [course, count] of Object.entries(videos)) {
      await page.goto(`/training/${course}`);
      await expect(
        page.locator('a[href^="https://www.youtube.com/watch?v="]')
      ).toHaveCount(count);
      await expect(
        page.getByText("Needs internet: this video", { exact: false })
      ).toHaveCount(count);
      await expect(page.locator("iframe")).toHaveCount(0);
    }
  });

  test("picture questions show a described picture", async ({
    page,
    request,
  }) => {
    await page.goto("/training/random-sampling");
    const blank = page.locator('img[alt^="Blank top section"]');
    const filled = page.locator('img[alt^="Three filled-in"]');
    await expect(blank).toHaveCount(5);
    await expect(filled).toHaveCount(3);
    for (const src of await filled.evaluateAll((all) =>
      all.map((i) => i.getAttribute("src")!)
    )) {
      expect((await request.get(src)).status(), src).toBe(200);
    }
  });
});
