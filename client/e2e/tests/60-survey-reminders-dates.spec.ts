import { expect, test } from "@playwright/test";

// #1063 item 4: once this year's last reminder has passed, say so.
test.describe("Census survey reminders (#1063)", () => {
  test("offers this year's dates until the last one", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-09-01T12:00:00-07:00"));
    await page.goto("/census-survey-reminders");
    await expect(
      page.getByRole("link", { name: "Add the recommended reminders" })
    ).toBeVisible();
  });

  test("says the next dates are not set after that", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-10-07T12:00:00-07:00"));
    await page.goto("/census-survey-reminders");
    await expect(
      page.getByText("dates for the next survey are not set yet")
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Add the recommended reminders" })
    ).toHaveCount(0);
    await expect(page.getByRole("img", { name: /QR code/ })).toHaveCount(0);
  });
});
