import { expect, test } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// #852: the public QR image address serves link and calendar codes; WiFi and
// text codes are for signed-in Admins

const FILE = "e2e-public-qr";
const clean = () =>
  getPool().query("DELETE FROM op_qr_codes WHERE filename LIKE ?", [
    `${FILE}%`,
  ]);

test.describe("QR image links", () => {
  test.beforeAll(clean);
  test.afterAll(async () => {
    await clean();
    await closePool();
  });

  test("by type and caller", async ({ request }) => {
    for (const [type, payload, open] of [
      ["link", "https://example.org", true],
      ["calendar", "BEGIN:VCALENDAR\nEND:VCALENDAR", true],
      ["wifi", "WIFI:S:e2e;T:WPA;P:e2e-only;;", false],
      ["text", "e2e text", false],
    ] as const) {
      const [result] = await getPool().query(
        `INSERT INTO op_qr_codes (qr_type, filename, payload, settings)
         VALUES (?, ?, ?, '{}')`,
        [type, `${FILE}-${type}`, payload]
      );
      const url = `/api/qr/${(result as { insertId: number }).insertId}.png`;

      const anonymous = await request.get(url);
      expect(anonymous.status(), type).toBe(open ? 200 : 404);
      const admin = await request.get(url, {
        headers: { cookie: buildSessionCookieHeader(1) },
      });
      expect(admin.status(), type).toBe(200);
      expect(admin.headers()["content-type"]).toBe("image/png");
    }
  });
});
