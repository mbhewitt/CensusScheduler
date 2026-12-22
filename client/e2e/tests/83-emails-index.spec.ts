import { expect, test } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// UX-57: the Emails page has an index that jumps to each email.
test("the Emails index jumps to the email", async ({ page }) => {
  await signInAsBuiltinAdmin(page);
  await page.goto("/emails");

  const index = page.getByRole("navigation", { name: "Emails on this page" });
  const links = index.getByRole("link");
  const last = links.last();
  const label = await last.innerText();
  await last.click();

  const heading = page.getByRole("heading", { exact: true, name: label });
  await expect(heading).toBeInViewport();
  // one link per email
  await expect(links).toHaveCount(
    await page.getByRole("main").getByRole("heading", { level: 2 }).count()
  );
});
