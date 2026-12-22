import { expect, test } from "@playwright/test";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";
import { closePool, getPool } from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// UX-44: the logs load a page at a time, and each row is readable on a phone.
const headers = { cookie: buildSessionCookieHeader(1) };
const PAGE = "/e2e-long-table";

test.describe("long tables (UX-44)", () => {
  test.beforeAll(async () => {
    await getPool().query("DELETE FROM op_telemetry WHERE page = ?", [PAGE]);
    // 60 rows now, numbered oldest to newest
    for (let i = 1; i <= 60; i += 1) {
      await getPool().query(
        `INSERT INTO op_telemetry (at, kind, page, message)
         VALUES (UTC_TIMESTAMP(3), 'error', ?, ?)`,
        [PAGE, `row ${String(i).padStart(2, "0")}`]
      );
    }
  });

  test.afterAll(async () => {
    await getPool().query("DELETE FROM op_telemetry WHERE page = ?", [PAGE]);
    await closePool();
  });

  test("the API pages, and pins the newest row while paging", async ({
    request,
  }) => {
    const get = async (query: string) =>
      (await (
        await request.get(`/api/logs?kind=telemetry&q=${PAGE}&${query}`, {
          headers,
        })
      ).json()) as { id: number; message: string }[];

    const all = await get("");
    expect(all).toHaveLength(60);
    const second = await get("limit=50&offset=50");
    expect(second.map((r) => r.id)).toEqual(all.slice(50).map((r) => r.id));
    const older = await get(`limit=5&upto=${all[10].id}`);
    expect(older.map((r) => r.id)).toEqual(all.slice(10, 15).map((r) => r.id));
    // nonsense falls back to safe bounds instead of failing
    expect(await get("limit=-3&offset=-1")).toHaveLength(1);
  });

  test("the page shows 50 at a time, readable on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInAsBuiltinAdmin(page);
    await page.goto("/logs");
    await page.getByRole("tab", { name: "Telemetry" }).click();
    await page.getByLabel("Text contains").fill(PAGE);

    const rows = page.getByRole("main").locator("tbody tr");
    await expect(rows).toHaveCount(50);
    await expect(page.locator("thead")).toBeHidden();
    await page.getByRole("button", { name: "Go to next page" }).first().click();
    await expect(rows).toHaveCount(10);
    // the cards fit the screen (the site footer is wider than a phone today)
    const box = await page.getByRole("main").locator("table").boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  });
});
