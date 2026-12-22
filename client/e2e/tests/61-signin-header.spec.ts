import { expect, test } from "@playwright/test";

import { cleanupAllTestData, closePool } from "../helpers/db";
import { provisionTabletDevice } from "../helpers/device";
import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// UX review package D: the way in and the way home (UX-22, 24, 54)
test.describe("Sign-in page and way home", () => {
  test.beforeAll(cleanupAllTestData);
  test.afterAll(closePool);

  test("says what it is and how a new volunteer joins", async ({ page }) => {
    await page.goto("/sign-in?returnTo=/shifts");
    await expect(
      page.getByRole("heading", { level: 1, name: "Black Rock City Census" })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "New here?" })).toBeVisible();
    // this is the offline build, so the outside link opens the address instead
    await page
      .getByRole("button", { name: "create a Burner Profile" })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "https://profiles.burningman.org/signup"
    );
    await page.keyboard.press("Escape");
    // same Burner Profile sign-in as the button above it, returnTo kept
    await expect(
      page.getByRole("link", { exact: true, name: "Join" })
    ).toHaveAttribute("href", "/api/auth/okta?returnTo=%2Fshifts");
  });

  test("a lab tablet, which has no Burner Profile, offers no Join", async ({
    page,
  }) => {
    await provisionTabletDevice(page.context());
    await page.goto("/sign-in");
    await expect(
      page.getByRole("button", { name: "Create account" })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Join" })).toHaveCount(0);
  });

  test("a failed sign-in says what to do, echoing only the code", async ({
    page,
  }) => {
    await page.goto("/sign-in?error=state_mismatch");
    const alert = page.getByRole("alert").filter({ hasText: "Contact us" });
    await expect(alert).toContainText("The sign-in didn't finish.");
    await expect(alert).toContainText("Error code: state_mismatch");

    await page.goto("/sign-in?error=callback_failed%3A%20internal%20detail");
    await expect(alert).toContainText("Something went wrong");
    await expect(alert).toContainText("Error code: callback_failed");
    await expect(alert).not.toContainText("internal detail");

    await page.goto("/sign-in?error=Please%20phone%20this%20number");
    await expect(alert).not.toContainText("phone this number");
  });

  test("an unknown address and the header both lead home", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/no-such-page");
    await expect(
      page.getByRole("heading", { name: "Page not found" })
    ).toBeVisible();
    await page.getByRole("link", { name: "Go to Census home" }).click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);

    await page.goto("/contact");
    // white on the dark bar: the theme's default text colour would hide it
    await expect(page.getByRole("banner").getByText("CENSUS")).toHaveCSS(
      "color",
      "rgb(255, 255, 255)"
    );
    await page.getByRole("link", { name: "Census home" }).click();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
  });
});
