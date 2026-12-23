// The accessibility floor: axe on the core pages, failing on serious and
// critical violations only, then the keyboard basics axe cannot see.
import { expect, test, type Page } from "@playwright/test";
import { type AxeResults, source as axeSource } from "axe-core";

import {
  CURRENT_SHIFT,
  FUTURE_SHIFT,
  ROLE_BEHAVIORAL_STANDARDS_ID,
  SHIFT_VOLUNTEER,
  signInAs,
  signInAsBuiltinAdmin,
} from "../fixtures/test-data";
import {
  assignRole,
  cleanupAllTestData,
  closePool,
  getPool,
  insertFullShift,
  insertVolunteer,
  insertVolunteerShift,
} from "../helpers/db";

// The brand colours belong to the coordinator and the owner (UX-37), so text in
// exactly these is let through. Once a new palette passes, empty this list.
const BRAND = ["#ea008b", "#bc9958"];

const expectAccessible = async (page: Page, where: string) => {
  await expect(page.getByRole("progressbar", { name: "Loading" })).toHaveCount(
    0
  );
  await expect(page.locator("main")).toHaveCount(1);
  await page.addScriptTag({ content: axeSource });
  const { violations } = await page.evaluate(() =>
    (
      window as unknown as {
        axe: { run: (c: Document, o: object) => Promise<AxeResults> };
      }
    ).axe.run(document, {
      runOnly: {
        type: "tag",
        values: [
          "wcag2a",
          "wcag2aa",
          "wcag21a",
          "wcag21aa",
          "wcag22aa",
          "best-practice",
        ],
      },
    })
  );
  const failures = violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .flatMap((v) =>
      v.nodes
        .filter(
          (n) =>
            !(
              v.id === "color-contrast" &&
              n.any.some(
                (c) =>
                  BRAND.includes(c.data?.fgColor) ||
                  BRAND.includes(c.data?.bgColor)
              )
            )
        )
        .map((n) => `${v.id}: ${n.target.join(" ")}\n${n.failureSummary}`)
    );
  expect(failures, where).toEqual([]);
};

const expectHeading = (page: Page) =>
  expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
const FORM_SLUG = "e2e-a11y";

test.describe("Accessibility basics", () => {
  test.beforeAll(async () => {
    await getPool().execute("DELETE FROM op_forms WHERE slug = ?", [FORM_SLUG]);
    await cleanupAllTestData();
    await insertVolunteer(SHIFT_VOLUNTEER);
    // without it the volunteer's home redirects to the agreement page
    await assignRole(
      SHIFT_VOLUNTEER.shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID
    );
    await insertFullShift(CURRENT_SHIFT);
    await insertFullShift(FUTURE_SHIFT);
    await insertVolunteerShift(
      SHIFT_VOLUNTEER.shiftboardId,
      CURRENT_SHIFT.timePositionId
    );
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_forms WHERE slug = ?", [FORM_SLUG]);
    await cleanupAllTestData();
    await closePool();
  });

  // no fade-ins, so axe never measures a half-faded colour
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
  });

  test("signed out: home and sign-in", async ({ page }) => {
    for (const url of ["/", "/sign-in"]) {
      await page.goto(url);
      await expectHeading(page);
      await expectAccessible(page, url);
    }
  });

  test("volunteer: home, shift list, shift detail, game", async ({ page }) => {
    await signInAs(page, SHIFT_VOLUNTEER);

    await page.goto(`/volunteers/${SHIFT_VOLUNTEER.shiftboardId}/info`);
    await expect(page.getByText("View my current shifts")).toBeVisible();
    await expectHeading(page);
    await expectAccessible(page, "volunteer home");

    await page.goto("/shifts");
    await expect(page.getByText(FUTURE_SHIFT.shiftName).first()).toBeVisible();
    await expectHeading(page);
    await expectAccessible(page, "shift list");

    await page.goto(`/shifts/${FUTURE_SHIFT.shiftTimesId}/volunteers`);
    await expect(
      page.getByText(FUTURE_SHIFT.positionName).first()
    ).toBeVisible();
    await expectHeading(page);
    await expectAccessible(page, "shift detail");

    await page.goto("/training/sampling-game");
    // the dialog needs a name; while it is open the page behind it is hidden
    await expect(
      page.getByRole("dialog", { name: "How to play" })
    ).toBeVisible();
    await expectAccessible(page, "practice game dialog");

    // the "no permission" message is that page's heading
    await page.goto("/roles");
    await expectHeading(page);
  });

  test("training course: heading levels never jump", async ({ page }) => {
    await page.goto("/training/basics");
    await expectHeading(page);
    const levels = await page
      .locator("h1, h2, h3, h4, h5, h6")
      .evaluateAll((all) => all.map((h) => Number(h.tagName[1])));
    expect(levels.filter((l, i) => l - (levels[i - 1] ?? 0) > 1)).toEqual([]);
  });

  test("admin: roster and the roles table", async ({ page }) => {
    await signInAsBuiltinAdmin(page);

    await page.goto(`/shifts/${CURRENT_SHIFT.shiftTimesId}/volunteers`);
    await expect(
      page.getByRole("switch", { name: /E2E Shifty.*checked in/ }).first()
    ).toBeVisible();
    await expectHeading(page);
    await expectAccessible(page, "roster");

    await page.goto("/roles");
    await expect(
      page.getByRole("button", { name: /^More actions for / }).first()
    ).toBeVisible();
    await expectHeading(page);
    await expectAccessible(page, "roles table");

    // a panel that is also embedded elsewhere must not bring a second main
    const made = await page.request.post("/api/forms", {
      data: { slug: FORM_SLUG, title: "E2E A11y form", year: 2096 },
    });
    const { formId } = await made.json();
    await page.goto(`/forms/${formId}/answers`);
    await expectHeading(page);
    await expectAccessible(page, "form answers");
  });

  test("keyboard: an admin reaches and uses the role rows", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto(`/volunteers/${SHIFT_VOLUNTEER.shiftboardId}/info`);
    const row = page.getByRole("button", { name: "Core Crew", exact: true });
    await row.focus();
    await expect(row).toBeFocused();
    await page.keyboard.press("Enter");
    // passes with or without the confirmation step from #1006
    const ask = page.getByRole("button", { name: "Add role" });
    const done = page.getByText(/has been added/i);
    await expect(ask.or(done)).toBeVisible();
    if (await ask.isVisible()) await ask.click();
    await expect(done).toBeVisible();
  });

  test("keyboard: skip link, visible focus, one tab stop per menu link", async ({
    page,
  }) => {
    await page.goto("/");
    await expectHeading(page);

    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" })
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("main")).toBeFocused();

    await page.goto("/");
    await expectHeading(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const menu = page.getByRole("button", { name: "Open menu" });
    await expect(menu).toBeFocused();
    await expect(menu).toHaveCSS("outline-style", "solid");
    await expect(menu).toHaveCSS("outline-width", "3px");

    await page.keyboard.press("Enter");
    const drawer = page.locator(".MuiDrawer-paper");
    await expect(drawer.getByRole("link", { name: "Sign in" })).toBeVisible();
    // a link wrapping a button is focused, and read out, twice
    await expect(drawer.locator("a button, a [role=button]")).toHaveCount(0);
  });

  test("reduced motion stops animations", async ({ page }) => {
    await page.goto("/");
    const repeats = await page.evaluate(() => {
      const el = document.body.appendChild(document.createElement("div"));
      el.style.animation = "spin 1s infinite";
      return getComputedStyle(el).animationIterationCount;
    });
    expect(repeats).toBe("1");
  });
});
