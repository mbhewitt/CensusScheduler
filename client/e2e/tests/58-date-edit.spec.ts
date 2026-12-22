import { expect, test } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";
import { signInAsBuiltinAdmin } from "../fixtures/test-data";

// #254: a date saved on /dates came back one day early (Thursday became
// Wednesday). Pin it from a Pacific-time browser.
const DATE_ID = 9_000_580;

test.use({ timezoneId: "America/Los_Angeles" });

test.describe("Editing a date keeps its day (#254)", () => {
  test.beforeAll(async () => {
    await getPool().execute(
      `INSERT INTO op_dates (date_id, date, datename, create_date, delete_date)
       VALUES (?, '2025-08-13', 'E2EDay', 1, 0)`,
      [DATE_ID]
    );
  });

  test.afterAll(async () => {
    await getPool().execute("DELETE FROM op_dates WHERE date_id = ?", [
      DATE_ID,
    ]);
    await closePool();
  });

  test("a Thursday stays a Thursday through save and reopen", async ({
    page,
  }) => {
    await signInAsBuiltinAdmin(page);
    await page.goto("/dates");

    const row = page.getByRole("row", { name: /E2EDay/ });
    const openDialog = async () => {
      await row.getByRole("button").click();
      await page.getByRole("menuitem", { name: "Update date" }).click();
      return page.getByRole("dialog");
    };

    // type the new day into the picker: month, day, year
    let dialog = await openDialog();
    await dialog.getByRole("spinbutton", { name: "Month" }).click();
    await page.keyboard.type("08202026");
    await dialog.getByRole("button", { name: "Update date" }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("2026, Aug 20");
    await expect(row).toContainText("Thu");

    // saving again without touching the date must not move it
    dialog = await openDialog();
    await dialog.getByRole("button", { name: "Update date" }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText("2026, Aug 20");

    const dates = await (await page.request.get("/api/dates")).json();
    expect(
      dates.find((d: { id: number }) => d.id === DATE_ID)?.date
    ).toBe("2026-08-20");
  });
});
