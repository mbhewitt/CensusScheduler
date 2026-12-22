import { expect, test } from "@playwright/test";

// #856: the public Home uses the section headers of the Burning Man
// volunteering page template. The CI build is on-playa, where the recruiting
// sections (How We Do It, Who You Are, What We Need, call to action) are hidden.
const TEMPLATE = [
  "Who We Are",
  "What We Do",
  "How We Do It",
  "Who You Are",
  "What We Need",
  "Learn More about BRC Census",
];

test("public Home has the template headers in order", async ({ page }) => {
  await page.goto("/");
  const headings = page.getByRole("main").getByRole("heading", { level: 2 });
  await expect(headings.filter({ hasText: "Who We Are" })).toBeVisible();
  const shown = (await headings.allTextContents()).filter((t) =>
    TEMPLATE.includes(t)
  );
  expect(shown).toEqual([
    "Who We Are",
    "What We Do",
    "Learn More about BRC Census",
  ]);
  await expect(page.getByText("Ready to be counted")).toHaveCount(0);
});
