"use client";

import { useEffect } from "react";

// Browser collector (#732, roadmap item 9; Mew: "mostly errors and UX issues
// such as delayed responses"). JS errors, failed (network or 5xx) and slow
// requests, slow page loads. Buffered in localStorage so offline tablets keep
// them, sent in batches with sendBeacon (never blocks a tap), capped and
// oldest-dropped. No SDK. Received by /api/telemetry.
const KEY = "census-telemetry";
const SLOW_MS = 3000;
const CAP = 200;

type Event = { kind: string; [k: string]: unknown };

const load = (): (Event & { t: number })[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
const save = (q: unknown[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(q.slice(-CAP)));
  } catch {
    // storage full or blocked: drop
  }
};
const record = (e: Event) =>
  save([...load(), { ...e, page: location.pathname, t: Date.now() }]);

const flush = () => {
  const q = load();
  if (!q.length || !navigator.onLine) return;
  const now = Date.now();
  const batch = q.slice(0, 50).map(({ t, ...e }) => ({ ...e, age: now - t }));
  if (navigator.sendBeacon("/api/telemetry", JSON.stringify(batch))) {
    save(q.slice(50));
  }
};

const pathOf = (input: RequestInfo | URL) => {
  const url = new URL(
    input instanceof Request ? input.url : String(input),
    location.href
  );
  return url.origin === location.origin ? url.pathname : url.host;
};

export const Telemetry = () => {
  useEffect(() => {
    const onError = (e: ErrorEvent) =>
      record({ kind: "error", message: String(e.message) });
    const onRejection = (e: PromiseRejectionEvent) =>
      record({
        kind: "error",
        message: String(e.reason?.message ?? e.reason),
      });
    const onHidden = () => document.visibilityState === "hidden" && flush();
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", onHidden);

    const realFetch = window.fetch;
    window.fetch = async (input, init) => {
      const t0 = performance.now();
      try {
        const res = await realFetch(input, init);
        const ms = Math.round(performance.now() - t0);
        if (res.status >= 500 || ms > SLOW_MS) {
          record({
            kind: res.status >= 500 ? "fetch-failed" : "fetch-slow",
            ms,
            status: res.status,
            target: pathOf(input),
          });
        }
        return res;
      } catch (err) {
        // aborted on purpose (navigation, SWR dedupe) isn't a problem
        if ((err as Error)?.name !== "AbortError") {
          record({
            kind: "fetch-failed",
            message: String((err as Error)?.message ?? err),
            ms: Math.round(performance.now() - t0),
            target: pathOf(input),
          });
        }
        throw err;
      }
    };

    const nav = performance.getEntriesByType("navigation")[0];
    if (nav && nav.duration > SLOW_MS) {
      record({ kind: "load-slow", ms: Math.round(nav.duration) });
    }
    flush();
    const timer = setInterval(flush, 30_000);
    return () => {
      window.fetch = realFetch;
      clearInterval(timer);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, []);
  return null;
};
