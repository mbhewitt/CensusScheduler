import { expect, test } from "@playwright/test";

import { buildSessionCookieValue } from "../helpers/session";

// #440 / #827: every page has a "?" with its own help, and /help prints them
// all as one manual.
test.describe("Page help", () => {
  test("the top bar opens help for the page you are on", async ({ page }) => {
    await page.goto("/reports");
    await page.getByRole("button", { name: "Help for this page" }).click();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Help: Reports" })
    ).toBeVisible();
    await expect(dialog.getByText("What this page is for")).toBeVisible();
  });

  test("/help prints every page; admin help is for admins", async ({
    page,
  }) => {
    await page.goto("/help");
    await expect(
      page.getByRole("button", { name: "Print the whole manual" })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { exact: true, name: "Shift detail" })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Admin help" })).toHaveCount(
      0
    );

    await page.context().addCookies([
      {
        name: "census-session",
        url: "http://localhost:3000",
        value: buildSessionCookieValue(1),
      },
    ]);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Admin help" })
    ).toBeVisible();

    // a closed page's text is in the document, and shows on paper
    await page.emulateMedia({ media: "print" });
    await expect(
      page.getByText("The groups that shift types belong to.")
    ).toBeVisible();
  });
});
