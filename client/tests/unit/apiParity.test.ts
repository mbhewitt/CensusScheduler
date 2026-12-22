import { strict as assert } from "node:assert";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// #852 (Mew 11/30): parity by design. The pumpkin bot, tablets, scripts and
// the app all go through the same API routes, so the same rules apply to
// everyone. A route nothing in the app calls is a second pathway; it needs a
// reviewed reason here. Never add a pumpkin-only data or action route; give
// the app the feature and let pumpkin call that.
const NOT_CALLED_BY_THE_APP: Record<string, string> = {
  "/api/admin/backfill-notify": "one-off admin script (CRON_SECRET)",
  "/api/census-reminders/[file]": "public files linked from emails",
  "/api/content/images/[id]": "image URLs stored inside saved HTML",
  "/api/cron/content-calendar": "daily reminder cron (CRON_SECRET)",
  "/api/cron/discord-roles": "Discord role-sync bot feed (CRON_SECRET, #414)",
  "/api/cron/email-queue": "ETL cron (CRON_SECRET)",
  "/api/cron/reconcile-ids": "ETL cron (CRON_SECRET)",
  "/api/cron/shift-lead-nudge": "ETL cron (CRON_SECRET)",
  "/api/dust": "public data feed",
  "/api/dust/shift_data.json": "public data feed",
  "/api/health-check": "container health check",
  "/api/planning-handoff": "planning site handoff (link from planning)",
  "/api/training/content/[...path]":
    "public course files, served at their /training/ URLs (#978)",
  // identity only: the bot's equivalent of signing in, no data or actions
  "/api/volunteers/[shiftboardId]/display": "pumpkin identity (names only)",
  "/api/volunteers/by-discord/[discordUserId]": "pumpkin identity",
};

const SRC = new URL("../../src/", import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

test("every API route is called by the app or has a reviewed reason", () => {
  const files = walk(SRC);
  const app = files
    // callers: UI code only (middleware/session/drafts list paths, not calls)
    .filter(
      (f) =>
        /\.tsx?$/.test(f) &&
        /\/src\/(app|components|hooks|state|utils)\//.test(f) &&
        !f.includes("/components/api/")
    )
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  const routes = files
    .filter((f) => f.includes("/pages/api/") && f.endsWith(".ts"))
    .map((f) => f.slice(join(SRC, "pages").length, -3).replace(/\/index$/, ""));
  const uncalled = routes.filter((r) => {
    const rx = r
      .replace(/[.*+?^${}()|\\]/g, "\\$&")
      .replace(/\\?\[[^/]*?\]/g, "[^/`\"'?]+");
    return !new RegExp(`${rx}(?![A-Za-z0-9_-])`).test(app);
  });
  assert.deepEqual(uncalled.sort(), Object.keys(NOT_CALLED_BY_THE_APP).sort());
});
