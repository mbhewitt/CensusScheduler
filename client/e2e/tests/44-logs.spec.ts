import { expect, test } from "@playwright/test";

import { closePool, getPool } from "../helpers/db";
import { buildSessionCookieHeader } from "../helpers/session";

// Roadmap item 9: every request lands in the access log; browser telemetry
// is accepted only with a session or tablet cookie; both read on /api/logs.
const ADMIN = 1; // builtin SuperAdmin
const headers = { cookie: buildSessionCookieHeader(ADMIN) };

test.describe("logs (item 9)", () => {
  test.afterAll(closePool);

  test("request is access-logged with who made it", async ({ request }) => {
    // unique path (the query string isn't logged), so only this request matches
    const path = `/api/e2e-access-${Date.now()}`;
    await request.get(`${path}?x=1`, { headers });
    await expect
      .poll(
        async () => {
          const rows = await (
            await request.get(`/api/logs?kind=access&q=${path}`, {
              headers,
            })
          ).json();
          return rows.find(
            (r: { shiftboardId: number }) => r.shiftboardId === ADMIN
          );
        },
        { timeout: 20_000 }
      )
      .toMatchObject({ method: "GET", path, status: 404 });
  });

  test("telemetry needs a session; logs are SuperAdmin only", async ({
    playwright,
    request,
  }) => {
    // fresh context: the shared one keeps the refreshed session cookie
    const anon = await playwright.request.newContext({
      baseURL: "http://localhost:3000",
    });
    const page = `/e2e-telemetry-${Date.now()}`;
    const event = [{ age: 0, kind: "fetch-slow", ms: 4000, page }];
    expect(
      (
        await anon.post("/api/telemetry", { data: JSON.stringify(event) })
      ).status()
    ).toBe(204);
    expect(
      (
        await request.post("/api/telemetry", {
          data: JSON.stringify(event),
          headers,
        })
      ).status()
    ).toBe(204);
    const [rows] = await getPool().query(
      "SELECT shiftboard_id FROM op_telemetry WHERE page = ?",
      [page]
    );
    expect(rows).toEqual([{ shiftboard_id: ADMIN }]);
    expect((await anon.get("/api/logs?kind=telemetry")).status()).toBe(401);
  });
});
