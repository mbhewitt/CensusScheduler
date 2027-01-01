import { expect, test } from "@playwright/test";

// The printable pocket card: on the course page, prints on one page, and the
// page is kept for reading with no connection.
const COURSES = [
  "basics",
  "random-sampling",
  "data-entry",
  "outreach",
  "databeast",
];

test.describe("Training pocket card", () => {
  for (const course of COURSES) {
    test(`${course} card prints on one page`, async ({ page }) => {
      await page.goto(`/training/${course}`);
      // by keyboard: a click can miss while the course rows are still loading
      await page
        .getByText("Pocket card: the key points on one page")
        .press("Enter");
      const card = page.locator(".pocket-card");
      await expect(
        card.getByRole("heading", { name: "Key steps" })
      ).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(
        card.getByRole("button", { name: "Print the card" })
      ).toBeHidden();
      await expect(
        page.getByRole("button", { name: /Sign in/ }).first()
      ).toBeHidden();
      const pdf = await page.pdf({ format: "Letter" });
      expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(
        1
      );
    });
  }

  // saved under the plain path; serving it when there's no network is checked in
  // tests/unit/swTraining.test.ts, and keeping it signed in off-playa in spec 58
  test("the course page is kept for offline reading", async ({ page }) => {
    await page.goto("/training/random-sampling");
    // not waitForFunction: it takes an async check's promise for a yes
    const kept = () =>
      page.evaluate(async () => {
        const copy = await caches.match("/training/random-sampling", {
          ignoreVary: true,
        });
        return (await copy?.text()) ?? "";
      });
    await expect.poll(kept).toContain("Who to call");
  });
});
