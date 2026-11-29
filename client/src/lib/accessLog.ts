import diagnostics from "node:diagnostics_channel";
import type { IncomingMessage, ServerResponse } from "node:http";

import { deviceName, readDeviceFromCookies } from "@/lib/device";
import { readSessionFromCookies } from "@/lib/session";

// Access log (#730, roadmap item 9, Mew 2026-11-29: "all"). Node's own http
// diagnostics channels see every request the server answers, pages and API
// alike, with the final status and time taken — no per-route wrapper, no
// middleware runtime change. Rows are buffered and written in batches, off the
// request path; a DB problem drops log rows, never a request.

// Static files, the socket.io polling and the health check are noise.
const SKIP =
  /^\/(_next\/(static|image)|api\/socket|socket\.io|api\/health-check)(\/|$)|\.(png|jpe?g|svg|webp|ico|gif|css|js|map|woff2?|ttf|webmanifest)$/;

export const parseCookies = (header: string | undefined) =>
  Object.fromEntries(
    (header ?? "")
      .split(";")
      .map((c) => c.trim().split("="))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, v.join("=")])
  ) as Record<string, string>;

// who made a request: verified session and tablet cookies only
export const whoFrom = (cookieHeader: string | undefined) => {
  const cookies = parseCookies(cookieHeader);
  return {
    device: deviceName(readDeviceFromCookies(cookies)),
    shiftboardId: readSessionFromCookies(cookies)?.shiftboardId ?? null,
  };
};

const cut = (s: unknown, n: number) =>
  typeof s === "string" && s ? s.slice(0, n) : null;

// one log row for a finished request, or null when it isn't worth keeping
export const accessRow = (
  req: Pick<IncomingMessage, "headers" | "method" | "socket" | "url">,
  status: number,
  ms: number
) => {
  const path = (req.url ?? "/").split("?")[0];
  // link prefetches are the router guessing, not someone opening a page
  if (SKIP.test(path) || req.headers["next-router-prefetch"]) return null;
  const { device, shiftboardId } = whoFrom(req.headers.cookie);
  const ip = req.headers["x-real-ip"] ?? req.socket?.remoteAddress;
  return [
    cut(req.method, 8) ?? "?",
    path.slice(0, 255),
    status,
    Math.round(ms),
    shiftboardId,
    device,
    cut(ip, 45),
    cut(req.headers["user-agent"], 255),
  ];
};

// Telemetry batches from the browser (#732, /api/telemetry).
export const KINDS = ["error", "fetch-failed", "fetch-slow", "load-slow"];
const MAX_AGE_MS = 7 * 24 * 3600 * 1000;

const int = (v: unknown, max: number) =>
  Number.isFinite(v)
    ? Math.min(Math.max(Math.round(v as number), 0), max)
    : null;

// a batch from the browser → rows, dropping anything malformed
export const telemetryRows = (body: unknown) =>
  (Array.isArray(body) ? body.slice(0, 50) : [])
    .filter((e) => e && KINDS.includes(e.kind) && cut(e.page, 255))
    .map((e) => [
      int(e.age, MAX_AGE_MS) ?? 0,
      e.kind,
      cut(e.page, 255),
      cut(e.target, 255),
      int(e.status, 999),
      int(e.ms, 3_600_000),
      cut(e.message, 500),
    ]);

type Row = NonNullable<ReturnType<typeof accessRow>>;

// ponytail: in-process buffer, lost on a crash; fine for an access log
const buffer: { row: Row; t: number }[] = [];
const started = new WeakMap<object, number>();
const FLUSH_MS = Number(process.env.ACCESS_LOG_FLUSH_MS) || 5000;

const flush = async () => {
  const batch = buffer.splice(0, 500);
  if (!batch.length) return;
  const { pool } = await import("lib/database");
  const now = Date.now();
  // at = DB clock minus how long the row waited, so both tables share one clock
  await pool
    .query(
      `INSERT INTO op_access_log
         (at, method, path, status, ms, shiftboard_id, device, ip, user_agent)
       VALUES ${batch.map(() => "(UTC_TIMESTAMP(3) - INTERVAL ? MICROSECOND, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`,
      batch.flatMap(({ row, t }) => [(now - t) * 1000, ...row])
    )
    .catch((err) => console.warn("[access-log] write failed:", err.message));
};

// Mew 2026-11-29: access 2 months, telemetry 1 month
const purge = async () => {
  const { pool } = await import("lib/database");
  await pool
    .query(
      "DELETE FROM op_access_log WHERE at < UTC_TIMESTAMP() - INTERVAL 2 MONTH"
    )
    .catch((err) => console.warn("[access-log] purge failed:", err.message));
  await pool
    .query(
      "DELETE FROM op_telemetry WHERE at < UTC_TIMESTAMP() - INTERVAL 1 MONTH"
    )
    .catch((err) => console.warn("[telemetry] purge failed:", err.message));
};

export const startAccessLog = () => {
  diagnostics.subscribe("http.server.request.start", (msg) => {
    started.set((msg as { request: object }).request, performance.now());
  });
  diagnostics.subscribe("http.server.response.finish", (msg) => {
    const { request, response } = msg as {
      request: IncomingMessage;
      response: ServerResponse;
    };
    const t0 = started.get(request);
    if (t0 === undefined) return;
    try {
      const row = accessRow(
        request,
        response.statusCode,
        performance.now() - t0
      );
      if (row) buffer.push({ row, t: Date.now() });
      if (buffer.length > 10000) buffer.shift(); // DB down: keep the newest
    } catch (err) {
      console.warn("[access-log] skipped a row:", (err as Error).message);
    }
  });
  setInterval(flush, FLUSH_MS).unref();
  setInterval(purge, 60 * 60 * 1000).unref();
};
