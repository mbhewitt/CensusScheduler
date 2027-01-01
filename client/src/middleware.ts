import { NextRequest, NextResponse } from "next/server";

import {
  actingAsAllowedBuild,
  extractActingAsToken,
  isCronPath,
  isProxiedRequest,
  verifyActingAsToken,
} from "@/lib/actingAs";
import { isBlockedWrite, isReadOnly, readOnlyMessage } from "@/lib/readOnly";
import {
  isTrainingPath,
  mayReadTraining,
  trainingNeedsSignIn,
} from "@/lib/trainingAccess";

// Only cookie PRESENCE is checked here; the API layer verifies the cookie. Two
// exceptions are verified here: training, which has no API layer behind it
// (lib/trainingAccess.ts), and the pumpkin acting-as Bearer (see below).
const SESSION_COOKIE_NAME = "census-session";
// A provisioned tablet carries this cookie; we treat its PRESENCE as "on-playa"
// so a walk-up on a lab tablet gets the same unauthenticated /shifts access the
// on-playa build grants. Presence is fine there because it only opens the
// non-PII shift LIST; the volunteer-detail endpoint stays withAuth
// (HMAC-verified) at the API layer regardless.
const DEVICE_COOKIE_NAME = "census-device";

// HOTFIX 2026-05-06: gate everything-except-allowlist on the census-session
// cookie. Public routes that volunteers (or new prospective volunteers) must
// be able to reach without a session go through the allowlist below.
//
// Cookie validity is verified server-side at the API layer (where we have
// access to crypto / Node APIs). The middleware only checks for cookie
// presence — a forged cookie passes here but fails at the API layer.
//
// This is a stopgap. The proper fix is per-route role-based authorization
// (issue #237). For now: block the obvious enumeration paths.

// On-playa deployments (passcode UI enabled) leave /shifts open so a
// walk-up volunteer with no session can see what's available without
// signing in. Off-playa (Okta-only, PIN_ENABLED=false) keeps it gated.
// NEXT_PUBLIC_* is inlined at build time, so this is a static decision
// per deployment.
const isOnPlaya = process.env.NEXT_PUBLIC_PIN_ENABLED !== "false";

const ALLOWLIST = [
  // Sign-in surface (must be reachable while unauthenticated)
  "/sign-in",
  "/api/sign-in",
  "/api/auth/okta",
  "/api/auth/okta/callback",

  // Tablet device provisioning (#015): the tablet scanning the QR is NOT logged
  // in, so the landing page and its claim endpoint must be reachable
  // unauthenticated. /api/auth/device reports provisioned-state for the sign-in
  // UI (also pre-login). NOTE: /api/provision/token is deliberately NOT here —
  // minting is super-admin only and goes through withSuperAdmin (needs session).
  "/provision",
  "/api/provision/claim",
  "/api/auth/device",
  "/api/auth/sign-out",
  // /api/auth/session is the cookie-validity probe used by
  // useSessionValidation to keep client SessionContext in sync with
  // the actual cookie. Must reach the handler (which returns 401 on
  // missing/bad cookie) — middleware can't 401 first or the client
  // can't distinguish stale state from genuinely-no-cookie.
  "/api/auth/session",
  // Read-only status for the site-wide banner — public, pre-login.
  "/api/read-only",
  // Browser telemetry (#732): the handler itself only accepts a verified
  // session or tablet cookie, and always answers 204.
  "/api/telemetry",
  // Editable copy (#795): GET /api/content is read by signed-out Home.
  // /api/content/[slug] (history, save) is SuperAdmin-gated in the handler.
  "/api/content",
  "/auth/complete",

  // Public information pages (per Mew, 2026-05-06)
  "/contact",
  // /api/contact accepts the form POST. Must be unauthenticated so
  // walk-up visitors with no session can actually send a message —
  // the /contact page was already allowlisted but its API was not,
  // so the form silently 401'd for everyone signed-out (#312).
  "/api/contact",
  "/help",
  "/reports",

  // Account creation (lets new volunteers self-register).
  // The page is at /volunteers/account/create but it POSTs to
  // /api/volunteers/account (no /create suffix — the handler file is
  // client/src/pages/api/volunteers/account/index.ts). Without the
  // bare /api/volunteers/account entry the self-signup POST gets 401
  // from this middleware before reaching the handler.
  "/volunteers/account/create",
  "/api/volunteers/account",

  // Volunteer dropdown for sign-in autocomplete — needed for on-playa
  // passcode UI. The handler answers only signed-in users and provisioned
  // devices.
  "/api/volunteers/dropdown",

  // Health / static
  "/_next",
  "/favicon.ico",
  "/banners",
  "/general",
  "/help/",
  "/reports/",

  // Public survey-reminder landing page + its hosted .ics files (#589).
  // Shareable from the newsletter; must work with no login / Burner Profile.
  // (.ics files go through middleware — .ics isn't in the matcher's static-
  // extension exclusion — so the asset dir needs allowlisting too.)
  "/census-survey-reminders",
  "/census-reminders",
  // ...served by this route with the published survey link (#795 4c)
  "/api/census-reminders",

  // Public perm-link to QR images (/api/qr/<id>.png) — embeddable anywhere.
  "/api/qr",

  // Scheduled machine-to-machine jobs (e.g. the shift-lead nudge). These
  // self-authenticate with CRON_SECRET at the handler, so they bypass the
  // session gate here rather than getting redirected to /sign-in.
  "/api/cron",

  // Dust app integration (#798): /api/dust does its own session check and
  // Okta redirect; /api/dust/shift_data.json authenticates by Bearer token.
  "/api/dust",
];

// On-playa-only allowlist — applied when effective-on-playa (build flag OR a
// provisioned-tablet cookie). Walk-up shifts view.
const ON_PLAYA_ALLOWLIST = ["/shifts", "/api/shifts"];

// Training files that need no session on-playa. Off-playa the sign-in check in
// middleware() answers first (#992), so nothing here opens them. The completion
// step (/training/confirmation/[code]) is gated everywhere — it credits a
// signed-in volunteer (see isPublicTrainingPage).
const TRAINING_ALLOWLIST = [
  "/training/index.json",
  "/training/courses",
  "/training/assets",
  "/training/guides",
];

// Home is public again as of 2026-05-25 — the page now hosts the
// login affordance inline (Okta button off-playa, "Sign in with
// passcode" link on-playa for the PIN form), so there's no longer a
// reason to redirect unauth visitors away from it. Reverts the
// PUBLIC_PATHS purge that came in with PR #337 / closed-#306.
// Exact-match public paths. /manifest.webmanifest is deliberately allowlisted
// here (exact match) rather than added to the matcher's static-extension
// exclusion: a broad `*.webmanifest` exclusion would let crafted API URLs like
// /api/shifts/types/1.webmanifest skip auth and reach unguarded dynamic
// handlers. The exact allowlist serves the one static file without opening that
// hole. The PWA icons/sw.js are safe via the extension exclusion (.png/.js).
// /api/training/quiz (#817): whoever can read a course can check answers; the
// route records a pass only for a signed-in volunteer. Off-playa both training
// routes need sign-in first (#992).
const PUBLIC_PATHS = new Set([
  "/",
  "/manifest.webmanifest",
  "/api/training/quiz",
  "/api/training/progress", // #954, same: records only when signed in
]);

// On-playa the offline course pages are readable without a session, so a
// walk-up volunteer at the Lab can study before signing in. Deliberately NOT
// a plain "/training" allowlist prefix: /training/confirmation/[code] records
// completion against the signed-in volunteer and must stay gated.
const isPublicTrainingPage = (pathname: string) =>
  /^\/training(\/[a-z0-9-]+(\/\d+)?)?$/.test(pathname) &&
  !pathname.startsWith("/training/confirmation");

function isAllowlisted(pathname: string, onPlaya: boolean): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  if (isPublicTrainingPage(pathname)) return true;
  const lists = onPlaya
    ? [...ALLOWLIST, ...TRAINING_ALLOWLIST, ...ON_PLAYA_ALLOWLIST]
    : [...ALLOWLIST, ...TRAINING_ALLOWLIST];
  for (const prefix of lists) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) return true;
  }
  return false;
}

const unauthorized = () =>
  new NextResponse(
    JSON.stringify({ statusCode: 401, message: "Authentication required" }),
    { status: 401, headers: { "content-type": "application/json" } }
  );

// API requests get a 401 instead of a redirect so callers see the error. Page
// requests redirect to /sign-in with a returnTo so the user lands back where
// they tried to go after authenticating.
function needsSignIn(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) return unauthorized();
  const url = req.nextUrl.clone();
  url.pathname = "/sign-in";
  url.search = "";
  url.searchParams.set("returnTo", pathname + search);
  return NextResponse.redirect(url);
}

// The static file server decodes percent-escapes, so judge the decoded path.
const decodePath = (pathname: string) => {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
};

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Read-only mode: freeze data mutations site-wide (even for admins), but let
  // people sign in and read. Checked first so it applies regardless of auth or
  // allowlist. The client also shows a banner (see useReadOnly), but this is
  // the enforcement. Runtime env — flips with a restart. See ONPLAYA_CUTOVER.md.
  if (isReadOnly() && isBlockedWrite(req.method, pathname)) {
    return new NextResponse(
      JSON.stringify({ statusCode: 423, message: readOnlyMessage() }),
      { status: 423, headers: { "content-type": "application/json" } }
    );
  }

  // Pumpkin acting-as Bearer (lib/actingAs.ts): VERIFY signature + expiry here
  // (not just presence), so a forged Bearer can't reach handlers that rely on
  // this gate. Never valid on an on-playa build, through nginx (loopback
  // only), on /api/cron (those use CRON_SECRET) or on pages.
  // The Node layer re-checks and binds method, path, body and the nonce.
  const actingAs = extractActingAsToken(req.headers.get("authorization"));
  if (actingAs) {
    if (
      !actingAsAllowedBuild() ||
      isProxiedRequest(req.headers.get("x-real-ip")) ||
      !pathname.startsWith("/api/") ||
      isCronPath(pathname)
    ) {
      return unauthorized();
    }
    if (!(await verifyActingAsToken(actingAs, process.env.PUMPKIN_SECRET))) {
      return unauthorized();
    }
    return NextResponse.next();
  }

  if (trainingNeedsSignIn() && isTrainingPath(decodePath(pathname))) {
    const cookies = Object.fromEntries(
      req.cookies.getAll().map((c) => [c.name, c.value])
    );
    return mayReadTraining(cookies)
      ? NextResponse.next({ headers: { "Cache-Control": "private, no-cache" } })
      : needsSignIn(req);
  }

  // Effective on-playa: build flag OR a provisioned-tablet cookie (presence
  // only — see DEVICE_COOKIE_NAME note). Opens walk-up /shifts on a lab tablet
  // without a login, same as an on-playa deploy.
  const onPlaya =
    isOnPlaya || Boolean(req.cookies.get(DEVICE_COOKIE_NAME)?.value);
  if (isAllowlisted(pathname, onPlaya)) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get(SESSION_COOKIE_NAME);
  if (cookie?.value) {
    return NextResponse.next();
  }

  return needsSignIn(req);
}

export const config = {
  runtime: "nodejs", // the training check verifies cookies with node crypto
  matcher: [
    // Run on every path except Next.js internals + static files. The
    // allowlist above filters within these paths. A percent-encoded path is
    // never treated as a static file: the file server decodes it, so
    // /%74raining/x.png would otherwise skip the training check.
    "/((?!_next/static|_next/image|favicon\\.ico|[^%]*\\.(?:png|jpg|jpeg|svg|webp|ico|gif|css|js|woff|woff2|ttf)$).*)",
    // training pictures are checked too (#992)
    "/training/:path*",
  ],
};
