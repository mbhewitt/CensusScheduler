import { test, expect } from "@playwright/test";

test.describe("Reports Page", () => {
  test("should load the reports page", async ({ page }) => {
    await page.goto("/reports");

    // The reports page should display
    await expect(page.getByText(/report/i).first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("should display historical report links", async ({ page }) => {
    await page.goto("/reports");

    // Should show links to past years (2024, 2023, etc.)
    await expect(page.getByText(/2024/)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/2023/)).toBeVisible();
  });

  test("clicking a report opens it in the viewer", async ({ page }) => {
    await page.goto("/reports");
    await page
      .getByText("Black Rock City Census 2024 Population Report")
      .click();
    await expect(page.locator("iframe")).toHaveAttribute(
      "src",
      "/reports/2024/index.html"
    );
  });
});

// #327 / #139: what the page is, plus links out that the tablets must not show
// (the e2e build is on playa; the link rule itself is in reportLinks.test.ts).
test.describe("Reports landing text", () => {
  test("explains the reports and hides internet links on playa", async ({
    page,
  }) => {
    await page.goto("/reports");

    await expect(
      page.getByText("Black Rock City (BRC) Census reports describe")
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      page.getByRole("link", { name: "Census Journal Explorer" })
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Census Report Archive" })
    ).toHaveCount(0);
  });
});
