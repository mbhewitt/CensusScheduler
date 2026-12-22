import crypto from "crypto";

import type { NextApiRequest } from "next";

import {
  actingAsAllowedBuild,
  consumeNonce,
  extractActingAsToken,
  isCronPath,
  isProxiedRequest,
  sha256Hex,
  verifyActingAsToken,
} from "@/lib/actingAs";
import { hasRole } from "@/lib/authz";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { ROLE_NO_LOGIN_ID } from "@/constants";

const COOKIE_NAME = "census-session";
// #467: second cookie of a sliding session, see buildOktaSessionCookies
const SID_COOKIE_NAME = "census-session-id";
// Session lifetime differs by deployment (per Mew 2026-07-02):
//   - On-playa lab tablets are SHARED — keep the window short so a set-down
//     tablet doesn't leave someone logged in as another volunteer/admin.
//   - Off-playa (Okta-only, NEXT_PUBLIC_PIN_ENABLED="false") volunteers sign
//     up from their own devices at home, so a 1-hour window just logs them
//     out mid-flow. Give them a full day.
// NEXT_PUBLIC_* is inlined at build time, so this is a per-build decision.
const SESSION_DURATION_MS =
  process.env.NEXT_PUBLIC_PIN_ENABLED === "false"
    ? 24 * 60 * 60 * 1000 // 24 hours off-playa (web)
    : 60 * 60 * 1000; // 1 hour on-playa (shared tablets)

// "Stay signed in until I log out" for installed PWAs (per Mew 2026-08-21).
// A volunteer who installs the app on their own phone and signs in via Okta
// gets a long-lived session so they aren't logged out mid-event. Passcode
// sign-in NEVER gets this (shared tablets) — only the Okta path passes
// persistent=true. 400 days is the max cookie lifetime Chrome will honor.
const PERSISTENT_SESSION_DURATION_MS = 400 * 24 * 60 * 60 * 1000;

interface SessionPayload {
  shiftboardId: number;
  expires: number;
  sid?: string; // #467: set = the session slides with activity
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error(
      "SESSION_SECRET env var is not set. Sign-in cannot proceed safely."
    );
  }
  return secret;
}

// `purpose` domain-separates the HMAC key so a token minted for one purpose
// (e.g. "dust") can never be replayed as a session cookie, or vice versa.
function getKey(purpose: string): string {
  return purpose ? `${getSecret()}:${purpose}` : getSecret();
}

function sign(payload: SessionPayload, purpose = ""): string {
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json, "utf8").toString("base64url");
  const hmac = crypto
    .createHmac("sha256", getKey(purpose))
    .update(b64)
    .digest("base64url");
  return `${b64}.${hmac}`;
}

function verify(value: string, purpose = ""): SessionPayload | null {
  const [b64, hmac] = value.split(".");
  if (!b64 || !hmac) return null;

  const expected = crypto
    .createHmac("sha256", getKey(purpose))
    .update(b64)
    .digest("base64url");

  const a = Buffer.from(hmac, "base64url");
  const b = Buffer.from(expected, "base64url");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  let payload: SessionPayload;
  try {
    payload = JSON.parse(Buffer.from(b64, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof payload.shiftboardId !== "number") return null;
  if (typeof payload.expires !== "number") return null;
  if (payload.expires < Date.now()) return null;

  return payload;
}

const cookie = (name: string, value: string, maxAgeMs: number) =>
  `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(maxAgeMs / 1000)}; Secure`;

export function buildSessionCookie(
  shiftboardId: number,
  persistent = false
): string {
  const durationMs = persistent
    ? PERSISTENT_SESSION_DURATION_MS
    : SESSION_DURATION_MS;
  const value = sign({
    shiftboardId,
    expires: Date.now() + durationMs,
  });
  return cookie(COOKIE_NAME, value, durationMs);
}

// #467 (Mew 2026-11-27): an off-playa web sign-in expires 24h after the last
// activity, not after sign-in. On-playa builds, provisioned tablets, passcode
// sign-in and installed PWAs keep the fixed window above. A sliding token
// names a second cookie that only sign-in sets and sign-out clears, so a
// renewal still in flight when someone signs out revives nothing.
// ponytail: that second cookie's max age (400 days) is the only overall cap,
// and it is the browser that enforces it.
export function buildOktaSessionCookies(
  shiftboardId: number,
  isPwa: boolean,
  cookies: Partial<Record<string, string>>
): string[] {
  if (isPwa || isOnPlayaRequest(cookies)) {
    return [buildSessionCookie(shiftboardId, isPwa)];
  }
  const sid = crypto.randomBytes(12).toString("base64url");
  return [
    slidingCookie(shiftboardId, sid),
    cookie(SID_COOKIE_NAME, sid, PERSISTENT_SESSION_DURATION_MS),
  ];
}

const slidingCookie = (shiftboardId: number, sid: string) =>
  cookie(
    COOKIE_NAME,
    sign({ shiftboardId, expires: Date.now() + SESSION_DURATION_MS, sid }),
    SESSION_DURATION_MS
  );

// A fresh 24h for a sliding session that is still valid, else null. The
// caller has already verified `session` (it came from withAuth).
export function renewedSessionCookie(
  session: { shiftboardId: number; sid?: string },
  cookies: Partial<Record<string, string>>
): string | null {
  if (!session.sid || isOnPlayaRequest(cookies)) return null;
  return slidingCookie(session.shiftboardId, session.sid);
}

export function buildClearSessionCookies(): string[] {
  return [cookie(COOKIE_NAME, "", 0), cookie(SID_COOKIE_NAME, "", 0)];
}

export function readSessionFromCookies(
  cookies: Partial<Record<string, string>>
): SessionPayload | null {
  const value = cookies[COOKIE_NAME];
  if (!value) return null;
  const session = verify(value);
  if (session?.sid && session.sid !== cookies[SID_COOKIE_NAME]) return null;
  return session;
}

// The session for an API request: the census-session cookie, OR a pumpkin
// acting-as Bearer (see lib/actingAs.ts). A request carrying a pumpkin Bearer
// is judged on the Bearer alone — a bad one is a 401 even with a valid cookie.
// Memoized per request: the nonce is single-use, so a second read in the same
// request must not re-burn it.
const requestSessions = new WeakMap<object, Promise<SessionPayload | null>>();

export function readSessionFromRequest(
  req: NextApiRequest
): Promise<SessionPayload | null> {
  let p = requestSessions.get(req);
  if (!p) {
    // #848: a NoLogin role ends a live session on its next request (the 401
    // makes the client sign itself out).
    // ponytail: one role lookup per authed request; cache if it ever shows up
    p = resolveRequestSession(req).then(async (s) =>
      s && (await hasRole(s.shiftboardId, ROLE_NO_LOGIN_ID)) ? null : s
    );
    requestSessions.set(req, p);
  }
  return p;
}

async function resolveRequestSession(
  req: NextApiRequest
): Promise<SessionPayload | null> {
  const token = extractActingAsToken(req.headers.authorization);
  if (!token) return readSessionFromCookies(req.cookies);

  const path = req.url ?? "";
  if (
    !actingAsAllowedBuild() ||
    isProxiedRequest(req.headers["x-real-ip"]) ||
    isCronPath(path.split("?")[0])
  ) {
    return null;
  }
  const payload = await verifyActingAsToken(token, process.env.PUMPKIN_SECRET);
  if (!payload) return null;
  if (payload.method !== req.method || payload.path !== path) return null;

  // Bind the body. Clients send JSON as a text/plain string and handlers
  // JSON.parse(req.body), so the raw string is what we hash. A parsed object
  // (application/json) or an unread stream (bodyParser: false uploads) can't
  // be bound to the token, so refuse those.
  let body: string;
  if (req.body === undefined || req.body === null || req.body === "") {
    const len = Number(req.headers["content-length"] ?? 0);
    if (len > 0) return null;
    body = "";
  } else if (typeof req.body === "string") {
    body = req.body;
  } else {
    return null;
  }
  if ((await sha256Hex(body)) !== payload.bodySha256) return null;

  if (!consumeNonce(payload.nonce, payload.exp)) return null;
  return { shiftboardId: payload.shiftboardId, expires: payload.exp };
}

// Short-lived bearer token for a third-party integration (see api/dust).
// Same signed format as the session cookie, but under a purpose-scoped key.
export function buildScopedToken(
  purpose: string,
  shiftboardId: number,
  ttlMs: number
): string {
  return sign({ shiftboardId, expires: Date.now() + ttlMs }, purpose);
}

export function readScopedToken(
  purpose: string,
  value: string | undefined
): SessionPayload | null {
  return value ? verify(value, purpose) : null;
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
