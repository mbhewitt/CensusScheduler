// Next.js calls this once per process at server boot. We use it to
// start the email queue worker (#307), the DB wedge heartbeat and the
// shift-release announcer (#869) and the access log (item 9). The
// Edge runtime is skipped — only the Node runtime can reach MySQL and
// Node SMTP.

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { bootstrapMailWorker } = await import("./lib/mail");
  bootstrapMailWorker();
  const { startDbHealthCheck } = await import("./lib/dbHealth");
  startDbHealthCheck();
  const { startShiftReleaseAnnouncer } = await import("./src/lib/shiftRelease");
  startShiftReleaseAnnouncer();
  const { startAccessLog } = await import("./src/lib/accessLog");
  startAccessLog();
}

// Log every unhandled server error with its route (#105). Clients only ever
// see Next's generic "Internal Server Error"; the real error stays in the logs.
export function onRequestError(
  err: unknown,
  request: { method: string; path: string }
) {
  // without the query string, as in the access log: it can carry a private key
  const path = request.path.split("?")[0];
  console.error(`[api-error] ${request.method} ${path}:`, err);
}
