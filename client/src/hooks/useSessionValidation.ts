"use client";

import { useContext, useEffect } from "react";

import { SESSION_SIGN_OUT } from "@/constants";
import { SessionContext } from "@/state/session/context";

// Detect a stale client-side session: SessionContext / localStorage says
// the user is authenticated, but the actual HMAC-signed cookie has
// expired or been cleared. Without this, the UI keeps rendering the
// authenticated branch (e.g. Home's "Welcome — view your account"
// button) and the user gets stuck in a spinner when they click anything
// that needs the cookie.
//
// Approach: on mount, when client state claims authenticated, fire one
// quiet GET to /api/auth/session. If 401, silently sign out client-side
// (no snackbar, no redirect) so the next render picks the unauth UI
// branch. If 200 / network error, do nothing — false positives here
// would log healthy users out.
//
// See issue #389.
//
// #467: that call is also what renews a sliding session, so when the answer
// says the session slides, call again while the person is using the app
// (input only, never a timer), at most once every PING_MS. On-playa, tablet
// and passcode sessions don't slide: one call per mount, as before.
const PING_MS = 5 * 60 * 1000;
const ACTIVITY = ["click", "keydown", "pointerdown", "scroll"];
const LISTEN = { capture: true, passive: true };

export const useSessionValidation = () => {
  const {
    sessionDispatch,
    sessionState: {
      settings: { isAuthenticated },
    },
  } = useContext(SessionContext);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    let last = 0;
    const check = () => {
      if (Date.now() - last < PING_MS) return;
      last = Date.now();
      fetch("/api/auth/session", { credentials: "same-origin" })
        .then(async (res) => {
          if (cancelled) return;
          if (res.status === 401) {
            sessionDispatch({ type: SESSION_SIGN_OUT });
          } else if (res.ok && (await res.json()).sliding && !cancelled) {
            // adding the same listener twice is a no-op
            ACTIVITY.forEach((e) => window.addEventListener(e, check, LISTEN));
          }
        })
        .catch(() => {
          // Network errors: leave client state alone. Better to keep a
          // healthy user signed in than to bounce them on a transient
          // blip.
        });
    };
    check();
    return () => {
      cancelled = true;
      ACTIVITY.forEach((e) => window.removeEventListener(e, check, LISTEN));
    };
  }, [isAuthenticated, sessionDispatch]);
};
