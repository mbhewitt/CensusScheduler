const BASE = "https://site.invalid";

// A path on this site: one leading "/" not followed by "/" or "\", visible
// ASCII only, and still on this site, without a leading "//", once the URL
// parser has resolved it.
export const isSitePath = (path: string) => {
  if (!/^\/(?![/\\])[!-~]*$/.test(path)) return false;
  const url = new URL(path, BASE);
  return url.origin === BASE && !url.pathname.startsWith("//");
};

// Compute a safe post-login landing path from a ?returnTo param. Every place
// that follows one goes through here.
//
// Honor returnTo only if it's a path on this site that is NOT *another*
// volunteer's personal page. On a shared tablet the pre-login page is often
// the previous user's account (/volunteers/{otherId}/...), and the middleware
// forwards it as ?returnTo; without this guard the freshly-signed-in user
// lands on that other person's account page (Miah landed on Lizard King's,
// reported 2026-09-03). Falls back to the signed-in user's own account.
//
// Used by the passcode form (SignIn.tsx), the already-signed-in redirect
// (SignInAuthGate.tsx) and Okta (callback.ts, AuthComplete.tsx).
export const safeReturnTo = (
  returnToParam: string | null | undefined,
  myId: number
): string => {
  const fallback = `/volunteers/${myId}/info`;
  if (!returnToParam || !isSitePath(returnToParam)) return fallback;
  // A /volunteers/{id}/... path for a DIFFERENT id is someone else's page.
  const foreign = returnToParam.match(/^\/volunteers\/(\d+)(?:\/|$)/);
  if (foreign && Number(foreign[1]) !== myId) return fallback;
  return returnToParam;
};
