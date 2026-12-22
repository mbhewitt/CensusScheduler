import { expect, type Page, test } from "@playwright/test";
import type { RowDataPacket } from "mysql2";

import { signInAsBuiltinAdmin } from "../fixtures/test-data";
import { closePool, getPool } from "../helpers/db";

// #1063 item 1: one shared board, one size, and looking at it changes nothing.
const stored = async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(
    "SELECT image_url FROM op_doodles WHERE id = 1"
  );
  return rows[0].image_url as string;
};
const size = (url: string) => {
  const head = Buffer.from(url.slice(22, 54), "base64");
  return [head.readUInt32BE(16), head.readUInt32BE(20)];
};
// a made-up saved drawing: a red square near the right edge of the full board
const seed = async (page: Page) => {
  const url = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1152;
    c.height = 768;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(1100, 40, 40, 40);
    return c.toDataURL();
  });
  await getPool().execute("UPDATE op_doodles SET image_url = ? WHERE id = 1", [
    url,
  ]);
  return url;
};
// the board on a phone
const openOnPhone = async (page: Page) => {
  await signInAsBuiltinAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const url = await seed(page);
  await page.goto("/doodle");
  await expect(page.locator(".MuiBackdrop-root")).toBeHidden();
  return { box: (await page.locator("canvas").boundingBox())!, url };
};

test.describe("Drawing board size (#1063)", () => {
  test.afterAll(async () => {
    await getPool().execute(
      "UPDATE op_doodles SET image_url = NULL WHERE id = 1"
    );
    await closePool();
  });

  test("looking at the board saves nothing", async ({ page }) => {
    const saves: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/doodle") && r.method() === "PATCH")
        saves.push(r.method());
    });
    const { box, url } = await openOnPhone(page);
    // the pointer passes over the board and leaves; then a tap that draws nothing
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.mouse.move(box.x + 60, box.y - 20);
    await page.mouse.click(box.x + 40, box.y + 40);
    await page.waitForTimeout(1500);
    expect(saves).toEqual([]);
    expect(await stored()).toBe(url);
  });

  test("a stroke from a phone keeps the whole board", async ({ page }) => {
    const { box } = await openOnPhone(page);
    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith("/api/doodle") && r.request().method() === "PATCH"
    );
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 80, { steps: 5 });
    await page.mouse.up();
    await saved;
    const url = await stored();
    expect(size(url)).toEqual([1152, 768]);
    // the mark at the far right is still there
    const red = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      return Array.from(ctx.getImageData(1120, 60, 1, 1).data);
    }, url);
    expect(red).toEqual([255, 0, 0, 255]);
  });

  test("the API takes only a picture of the whole board", async ({ page }) => {
    await signInAsBuiltinAdmin(page);
    const res = await page.request.patch("/api/doodle", {
      data: JSON.stringify({
        imageUrl:
          "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      }),
    });
    expect(res.status()).toBe(400);
  });
});
