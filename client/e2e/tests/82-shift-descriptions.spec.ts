import { expect, test } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";
import { closePool, getPool } from "../helpers/db";

// #405: a shift type's descriptions next to pasted official text.
const TYPE_ID = 3; // "Gate Sampling" from the reference seed
const DETAILS = "<p>Samplers hand out surveys. Bring a kite.</p>";
let before: string | null = null;

test.describe("shift description check (#405)", () => {
  test.beforeAll(async () => {
    const [rows] = await getPool().query(
      "SELECT shift_details FROM op_shift_name WHERE shift_name_id = ?",
      [TYPE_ID]
    );
    before = (rows as { shift_details: string | null }[])[0].shift_details;
    await getPool().execute(
      "UPDATE op_shift_name SET shift_details = ? WHERE shift_name_id = ?",
      [DETAILS, TYPE_ID]
    );
  });
  test.afterAll(async () => {
    await getPool().execute(
      "UPDATE op_shift_name SET shift_details = ? WHERE shift_name_id = ?",
      [before, TYPE_ID]
    );
    await closePool();
  });

  test("marks what differs from the pasted text", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/shifts/types");
    await page.getByRole("link", { name: "Check descriptions" }).click();
    await page.getByRole("combobox", { name: "Shift type" }).click();
    await page.getByRole("option", { name: "Gate Sampling" }).click();
    await page
      .getByLabel("Reference text")
      .fill("Samplers hand out surveys. Wear closed-toe shoes.");

    // first(): other specs add their own lines to this shift type
    await expect(page.getByText("Same as the reference").first()).toBeVisible();
    await expect(page.getByText("Not in the reference").first()).toBeVisible();
    await expect(
      page.getByRole("listitem").filter({ hasText: "Wear closed-toe shoes." })
    ).toBeVisible();
  });
});
