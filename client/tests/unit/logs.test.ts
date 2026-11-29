import assert from "node:assert/strict";
import { after, test } from "node:test";

process.env.SESSION_SECRET ??= "test-secret";

import { pool } from "../../lib/database";
import { accessRow, telemetryRows } from "../../src/lib/accessLog";
import { buildDeviceCookie, cleanLabel } from "../../src/lib/device";

// lib/session pulls in the DB pool (via authz); let the process exit
after(() => pool.end());

const req = (url: string, headers: Record<string, string> = {}) => ({
  headers,
  method: "GET",
  socket: { remoteAddress: "10.0.0.1" } as never,
  url,
});

test("access row: query dropped, noise skipped, tablet number logged", () => {
  const cookie = buildDeviceCookie("rand0m", "C-07").split(";")[0];
  assert.deepEqual(
    accessRow(req("/shifts?token=secret", { cookie }), 200, 12.4),
    ["GET", "/shifts", 200, 12, null, "C-07", "10.0.0.1", null]
  );
  for (const url of [
    "/_next/static/x.js",
    "/api/socket",
    "/logo.png",
    "/api/health-check",
  ]) {
    assert.equal(accessRow(req(url), 200, 1), null, url);
  }
  assert.equal(
    accessRow(req("/shifts", { "next-router-prefetch": "1" }), 200, 1),
    null
  );
  // a forged device cookie is not believed
  assert.equal(
    accessRow(req("/", { cookie: "census-device=x.y" }), 200, 1)?.[5],
    null
  );
});

test("telemetry rows: bad events dropped, values clamped", () => {
  const rows = telemetryRows([
    {
      age: 1000,
      kind: "fetch-slow",
      ms: 4200.7,
      page: "/shifts",
      status: 200,
      target: "/api/shifts",
    },
    { kind: "nope", page: "/" },
    { kind: "error" },
    { age: -5, kind: "error", message: "x".repeat(900), page: "/" },
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], [
    1000,
    "fetch-slow",
    "/shifts",
    "/api/shifts",
    200,
    4201,
    null,
  ]);
  assert.equal(rows[1][0], 0);
  assert.equal(String(rows[1][6]).length, 500);
  assert.deepEqual(telemetryRows({ kind: "error" }), []);
});

test("tablet numbers", () => {
  assert.equal(cleanLabel(" c-07 "), "C-07");
  assert.equal(cleanLabel("C 07; DROP"), undefined);
  assert.equal(cleanLabel(""), undefined);
});

test("tablet on writes: escaped, NULL off a tablet", async () => {
  const { actorDevice, actorStore } = await import("../../src/lib/actor");
  assert.equal(actorDevice(), "NULL");
  assert.equal(actorStore.run({ device: "C-07" }, actorDevice), "'C-07'");
  assert.equal(actorStore.run({ device: "a'b" }, actorDevice), "'a\\'b'");
});

test("history diff: changed columns only; created shows what was set", async () => {
  const { changesOf } = await import("../../src/pages/api/history/index");
  const cols = ["checked_in", "notes"];
  assert.deepEqual(
    changesOf(
      { h_checked_in: 1, h_notes: null, p_checked_in: 0, p_notes: null },
      cols
    ),
    [{ after: "1", before: "0", col: "checked_in" }]
  );
  assert.deepEqual(
    changesOf({ _created: 1, h_checked_in: 0, h_notes: null }, cols),
    [{ after: "0", before: null, col: "checked_in" }]
  );
});
