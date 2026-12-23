import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { generateNewUserShiftboardId } from "@/lib/newUserId";
import { buildSessionCookie } from "@/lib/session";
import { hasRole } from "@/lib/authz";
import { ROLE_NO_LOGIN_ID } from "@/constants";
import { generatePasscode } from "@/utils/generatePasscode";
import { safeReturnTo } from "@/utils/safeReturnTo";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

interface OktaTokenResponse {
  access_token: string;
  id_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

interface OktaUserInfo {
  sub: string; // unique Okta user ID
  email: string;
  name?: string;
  given_name?: string;
  family_name?: string;
  preferred_username?: string;
  nickname?: string;
  // BM custom claim returned by the standard `profile` scope
  playaname?: string;
  // Burner Profile GUID (UUID) -- BM custom claim, also in the id_token
  bpguid?: string;
  // BM custom duplicates of given_name / family_name
  firstName?: string;
  lastName?: string;
}

// fetch with retries that ride through transient outages without the user
// seeing them. Observed behavior in prod: occasional ~60s windows where
// POSTs to login.burningman.org (Cloudflare) fail with `fetch failed`,
// while other endpoints stay reachable. Most likely a stale pooled
// connection or CDN-side hiccup that recovers when we reconnect.
//
// 5 attempts, fail-fast 8s timeout per attempt, exponential backoff
// (250ms, 750ms, 2.5s, 6s) with light jitter -- worst-case total wait
// ~50s. Anything longer than that we want to surface to the user.
async function fetchWithRetry(
  url: string,
  init: RequestInit,
  label: string
): Promise<Response> {
  const maxAttempts = 5;
  const perAttemptTimeoutMs = 8_000;
  const backoffsMs = [250, 750, 2_500, 6_000]; // length === maxAttempts - 1
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(perAttemptTimeoutMs),
      });
    } catch (err) {
      lastErr = err;
      const causeStr =
        err instanceof Error && err.cause
          ? `${(err.cause as { code?: string }).code ?? ""}: ${(err.cause as { message?: string }).message ?? ""}`
          : "";
      console.warn(
        `${label} attempt ${attempt}/${maxAttempts} failed:`,
        err instanceof Error ? err.message : err,
        causeStr ? `| cause: ${causeStr}` : ""
      );
      if (attempt === maxAttempts) break;
      const backoff = backoffsMs[attempt - 1];
      // jitter +/- 20% so concurrent retries don't synchronize on a CDN
      const jittered = backoff * (0.8 + Math.random() * 0.4);
      await new Promise((resolve) => setTimeout(resolve, jittered));
    }
  }
  // Surface err.cause if present -- without it Node's fetch errors just say
  // "fetch failed" which is useless for diagnosing.
  const top = lastErr instanceof Error ? lastErr.message : String(lastErr);
  const cause =
    lastErr instanceof Error && lastErr.cause
      ? ` (${(lastErr.cause as { code?: string; message?: string }).code ?? ""}${
          (lastErr.cause as { message?: string }).message
            ? `: ${(lastErr.cause as { message: string }).message}`
            : ""
        })`
      : "";
  throw new Error(
    `${label} failed after ${maxAttempts} attempts: ${top}${cause}`
  );
}

// helper: exchange authorization code for tokens
async function exchangeCode(
  code: string,
  codeVerifier: string
): Promise<OktaTokenResponse> {
  const issuer = process.env.OKTA_ISSUER!;
  const clientId = process.env.OKTA_CLIENT_ID!;
  const clientSecret = process.env.OKTA_CLIENT_SECRET!;
  const redirectUri = process.env.OKTA_REDIRECT_URI!;

  const tokenUrl = `${issuer}/v1/token`;
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
    code_verifier: codeVerifier,
  });

  const resp = await fetchWithRetry(
    tokenUrl,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    },
    "Token exchange"
  );

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Token exchange failed: ${resp.status} ${text}`);
  }

  return resp.json();
}

// helper: fetch user profile from Okta
async function fetchUserInfo(
  accessToken: string
): Promise<OktaUserInfo> {
  const issuer = process.env.OKTA_ISSUER!;
  const resp = await fetchWithRetry(
    `${issuer}/v1/userinfo`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    "UserInfo"
  );

  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`UserInfo failed: ${resp.status} ${text}`);
  }

  return resp.json();
}

// helper: build the volunteer account response (same shape as sign-in)
async function buildAccountResponse(shiftboardId: number) {
  const [dbVolunteerList] = await pool.query<RowDataPacket[]>(
    `SELECT
      email,
      create_volunteer,
      location,
      notes,
      playa_name,
      shiftboard_id,
      world_name
    FROM op_volunteers
    WHERE shiftboard_id=?
    AND delete_volunteer=false`,
    [shiftboardId]
  );
  const volunteer = dbVolunteerList[0];
  if (!volunteer) return null;

  const [dbRoleList] = await pool.query<RowDataPacket[]>(
    `SELECT r.role, r.role_id
    FROM op_volunteer_roles AS vr
    JOIN op_roles AS r ON vr.role_id=r.role_id AND vr.remove_role=false
      AND r.delete_role=false
    WHERE vr.shiftboard_id=?`,
    [shiftboardId]
  );
  const roleList = dbRoleList.map(({ role, role_id }) => ({
    id: role_id,
    name: role,
  }));

  return {
    email: volunteer.email,
    isCreated: volunteer.create_volunteer,
    location: volunteer.location ?? "",
    notes: volunteer.notes ?? "",
    playaName: volunteer.playa_name,
    roleList,
    shiftboardId: volunteer.shiftboard_id,
    worldName: volunteer.world_name,
  };
}

// #499: a lost or stale state cookie (closed private window, a second tab, a
// slow Okta login) is cured by starting over, so do that once ourselves. The
// code in hand is never exchanged. "Already restarted" rides the state through
// Okta rather than a cookie: a browser that drops cookies would loop.
const restartOnce = (
  res: NextApiResponse,
  state: string,
  error: string,
  isPwa = false
) => {
  const [random, ...rest] = state.split("|");
  const restarted = random.startsWith("retry-");
  const params = new URLSearchParams(
    restarted ? { error } : { retry: "1" }
  );
  if (rest.length) params.set("returnTo", rest.join("|"));
  if (isPwa && !restarted) params.set("pwa", "1");
  return res.redirect(`${restarted ? "/sign-in" : "/api/auth/okta"}?${params}`);
};

// An Okta sign-in that takes over an account by email: on an account made by
// sign-up or Okta, whoever made it chose the email and may not be this person,
// so its passcode is cleared. Imported accounts (email locked) keep theirs.
// Read from row history, by id or by email: the flag can be switched off and
// the id changed before this sign-in, and neither may save the passcode.
const wasMadeBySignUp = async (shiftboardId: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_volunteers AS v
    JOIN op_volunteers FOR SYSTEM_TIME ALL AS h
      ON h.create_volunteer AND (h.shiftboard_id=v.shiftboard_id OR h.email=v.email)
    WHERE v.shiftboard_id=?
    LIMIT 1`,
    [shiftboardId]
  );
  return rows.length > 0;
};

// GET /api/auth/okta/callback — handle Okta OIDC callback
const oktaCallback = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }

  if (process.env.NEXT_PUBLIC_OKTA_ENABLED !== "true") {
    return res.status(403).json({
      statusCode: 403,
      message: "Okta sign-in is not enabled for this deployment",
    });
  }

  const { code, state, error, error_description } = req.query;

  // Okta returned an error
  if (error) {
    return res.redirect(
      `/sign-in?error=${encodeURIComponent(String(error_description || error))}`
    );
  }

  if (!code || !state) {
    return res.redirect("/sign-in?error=missing_params");
  }

  // validate state and retrieve code verifier from cookie
  const oauthCookie = req.cookies.oauth_state;
  if (!oauthCookie) {
    return restartOnce(res, String(state), "missing_state");
  }

  let storedState: string;
  let codeVerifier: string;
  let isPwa = false;
  try {
    const parsed = JSON.parse(decodeURIComponent(oauthCookie));
    storedState = parsed.state;
    codeVerifier = parsed.codeVerifier;
    isPwa = parsed.pwa === true;
  } catch (err) {
    // Log the raw cookie value (truncated) so we can diagnose the
    // intermittent "[object Object]" SyntaxError seen in prod.
    console.error(
      "OAuth state cookie parse failed:",
      err,
      "raw cookie:",
      oauthCookie.slice(0, 80)
    );
    return restartOnce(res, String(state), "invalid_state");
  }

  // extract returnTo from state param (format: "randomhex|/path/to/page")
  const stateStr = String(state);
  const pipeIndex = stateStr.indexOf("|");
  const receivedState = pipeIndex >= 0 ? stateStr.substring(0, pipeIndex) : stateStr;
  const returnTo = pipeIndex >= 0 ? stateStr.substring(pipeIndex + 1) : "";

  if (receivedState !== storedState) {
    return restartOnce(res, stateStr, "state_mismatch", isPwa);
  }

  // clear the oauth cookie
  res.setHeader("Set-Cookie", [
    "oauth_state=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
  ]);

  try {
    // exchange code for tokens
    const tokens = await exchangeCode(String(code), codeVerifier);

    // fetch user profile
    const userInfo = await fetchUserInfo(tokens.access_token);
    const oktaId = userInfo.sub;
    const email = userInfo.email;
    // Default when Okta hasn't set an explicit playa name: the volunteer's
    // FIRST name. Do NOT fall back to preferred_username — in Okta/OIDC that's
    // the login identifier and is almost always the email, which is how emails
    // were leaking in as playa names.
    const playaName =
      userInfo.playaname ||
      userInfo.given_name ||
      userInfo.nickname ||
      "";
    const worldName = userInfo.name || `${userInfo.given_name || ""} ${userInfo.family_name || ""}`.trim() || email;

    if (!email) {
      return res.redirect("/sign-in?error=no_email");
    }

    // try to find existing volunteer by okta_id first, then by email
    let shiftboardId: number | null = null;

    // 1. check by okta_id
    const [byOktaId] = await pool.query<RowDataPacket[]>(
      "SELECT shiftboard_id FROM op_volunteers WHERE okta_id=?",
      [oktaId]
    );
    if (byOktaId.length > 0) {
      shiftboardId = byOktaId[0].shiftboard_id;

      // sync profile data from Okta
      await pool.query(
        `UPDATE op_volunteers
        SET changed_by = ${actor()}, playa_name=?, world_name=?,
            email_bounced_at=IF(email <=> ?, email_bounced_at, NULL), email=?
        WHERE shiftboard_id=?`,
        [playaName, worldName, email, email, shiftboardId]
      );
    }

    // 2. check by email on op_volunteers
    if (!shiftboardId) {
      const [byEmail] = await pool.query<RowDataPacket[]>(
        "SELECT shiftboard_id FROM op_volunteers WHERE email=?",
        [email]
      );
      if (byEmail.length > 0) {
        shiftboardId = byEmail[0].shiftboard_id;

        // link okta_id and sync profile
        await pool.query(
          `UPDATE op_volunteers
          SET changed_by = ${actor()}, okta_id=?, playa_name=?, world_name=?,
              passcode=IF(?, NULL, passcode)
          WHERE shiftboard_id=?`,
          [
            oktaId,
            playaName,
            worldName,
            await wasMadeBySignUp(shiftboardId!),
            shiftboardId,
          ]
        );
      }
    }

    // 3. check by email in sb_pinfo (Shiftboard email history, SCD2).
    //    This catches the case where the BM volunteer record exists with
    //    a canonical shiftboard_id but the row has never been imported
    //    into op_volunteers yet (or never been linked to Okta). The lookup
    //    matches any historical email -- it preferes the current row
    //    (valid_to IS NULL) but falls back to the most recently valid
    //    historical row if the user's Okta email is an older one.
    //
    //    Wrapped in try/catch so deployments that don't have sb_pinfo yet
    //    (e.g. on-playa boxes) fall through to the create-new branch.
    if (!shiftboardId) {
      try {
        const [bySbPinfo] = await pool.query<RowDataPacket[]>(
          `SELECT shiftboard_id FROM sb_pinfo
           WHERE email=?
           ORDER BY (valid_to IS NULL) DESC, valid_from DESC
           LIMIT 1`,
          [email]
        );
        if (bySbPinfo.length > 0) {
          const canonicalId = bySbPinfo[0].shiftboard_id;

          // Does op_volunteers already have this canonical id (e.g. from
          // a prior DB seed) but with no Okta link yet? Link and sync.
          const [existingByCanonical] = await pool.query<RowDataPacket[]>(
            "SELECT shiftboard_id FROM op_volunteers WHERE shiftboard_id=?",
            [canonicalId]
          );
          if (existingByCanonical.length > 0) {
            shiftboardId = canonicalId;
            await pool.query(
              `UPDATE op_volunteers
              SET changed_by = ${actor()}, okta_id=?, playa_name=?, world_name=?,
                  email_bounced_at=IF(email <=> ?, email_bounced_at, NULL), email=?,
                  passcode=IF(?, NULL, passcode)
              WHERE shiftboard_id=?`,
              [
                oktaId,
                playaName,
                worldName,
                email,
                email,
                // read before this UPDATE changes the email
                await wasMadeBySignUp(canonicalId),
                shiftboardId,
              ]
            );
          } else {
            // Canonical id known from Shiftboard history but no row exists
            // here yet -- create one using the canonical id (NOT a random
            // generateId) so we stay consistent with the rest of the
            // Census ecosystem. Treat them like any other new volunteer
            // (auto-generate a passcode) -- we just already know their
            // shiftboard_id. Per Mew 2026-06-10.
            const passcode = generatePasscode();
            await pool.query<RowDataPacket[]>(
              `INSERT INTO op_volunteers (
                changed_by, shiftboard_id, playa_name, world_name, email, okta_id, passcode, create_volunteer
              ) VALUES (${actor()}, ?, ?, ?, ?, ?, ?, true)`,
              [canonicalId, playaName, worldName, email, oktaId, passcode]
            );
            shiftboardId = canonicalId;
          }
        }
      } catch (sbErr) {
        // sb_pinfo missing or query failed -- not fatal, fall through to
        // creating a new volunteer with a generated id below.
        console.warn(
          "sb_pinfo lookup skipped:",
          sbErr instanceof Error ? sbErr.message : sbErr
        );
      }
    }

    // 4. create new volunteer with a generated id
    if (!shiftboardId) {
      // 10M+ range: never a real Shiftboard id (#226).
      const newId = await generateNewUserShiftboardId();
      // Auto-generate a 4-digit passcode so the volunteer can sign in
      // on-playa via the tablet PIN UI without an admin having to set
      // one for them. The volunteer can see and update it from /info.
      const passcode = generatePasscode();

      await pool.query<RowDataPacket[]>(
        `INSERT INTO op_volunteers (
          changed_by, shiftboard_id, playa_name, world_name, email, okta_id, passcode, create_volunteer
        ) VALUES (${actor()}, ?, ?, ?, ?, ?, ?, true)`,
        [newId, playaName, worldName, email, oktaId, passcode]
      );
      shiftboardId = newId;
    }

    // Burner Profile GUID + separate first/last name: one write here covers
    // every branch above. COALESCE keeps what we have when Okta omits a claim.
    // Wrapped so a box without the columns (migrations 019/020) never blocks a login.
    try {
      await pool.query(
        `UPDATE op_volunteers
        SET changed_by = ${actor()}, bpguid=COALESCE(?, bpguid), first_name=COALESCE(?, first_name), last_name=COALESCE(?, last_name)
        WHERE shiftboard_id=?`,
        [
          userInfo.bpguid || null,
          (userInfo.given_name || userInfo.firstName || "").trim() || null,
          (userInfo.family_name || userInfo.lastName || "").trim() || null,
          shiftboardId,
        ]
      );
    } catch (bpErr) {
      console.warn("bpguid/name save skipped:", bpErr instanceof Error ? bpErr.message : bpErr);
    }

    // Roles-on-login: grant any camp/staff roles the roster (migration 007)
    // lists for this email that the volunteer doesn't already hold. ADDITIVE
    // only — never removes a role. This is how camp-roster folks who've never
    // logged into the app get their role the moment they first sign in (they
    // can't have op_volunteer_roles rows before their account exists, FK). Same
    // spirit as the sampler-role recommendation in census-python, but keyed to
    // a manual roster instead of shift history. Wrapped so a roster miss or a
    // deployment without the table never blocks login.
    try {
      const [rosterRows] = await pool.query<RowDataPacket[]>(
        "SELECT role_id FROM op_role_grant_roster WHERE LOWER(email)=LOWER(?)",
        [email]
      );
      for (const { role_id } of rosterRows) {
        // per-row: one bad roster row (e.g. a role_id missing from op_roles)
        // only skips itself, not the user's remaining roles (#454)
        try {
          await pool.query(
            `INSERT INTO op_volunteer_roles (changed_by, shiftboard_id, role_id, add_role, remove_role)
             VALUES (${actor()}, ?, ?, true, false)
             ON DUPLICATE KEY UPDATE changed_by=VALUES(changed_by), add_role=true, remove_role=false`,
            [shiftboardId, role_id]
          );
        } catch (rowErr) {
          console.warn(
            "roster role grant skipped for role",
            role_id,
            rowErr instanceof Error ? rowErr.message : rowErr
          );
        }
      }
    } catch (rosterErr) {
      console.warn(
        "roster role grant skipped:",
        rosterErr instanceof Error ? rosterErr.message : rosterErr
      );
    }

    // Off-book SAP linking: if a super-admin pre-managed SAPs for this email
    // before the person had an account, claim that off-book entry now and move
    // any SAPs assigned by email onto this shiftboard_id. Additive + wrapped so
    // a miss or a deployment without the table never blocks login.
    try {
      const [offbookRows] = await pool.query<RowDataPacket[]>(
        "SELECT email FROM op_sap_offbook WHERE LOWER(email)=LOWER(?) AND linked_shiftboard_id IS NULL",
        [email]
      );
      if (offbookRows.length > 0) {
        // Move the SAPs BEFORE flipping the link flag: if this fails, the flag
        // stays null and the whole block retries on the next login (rather than
        // stranding email-assigned SAPs behind an already-set flag).
        await pool.query(
          `UPDATE op_saps
              SET changed_by = ${actor()}, shiftboard_id=?, assigned_email=NULL
            WHERE LOWER(assigned_email)=LOWER(?) AND shiftboard_id IS NULL`,
          [shiftboardId, email]
        );
        await pool.query(
          `UPDATE op_sap_offbook SET changed_by = ${actor()}, linked_shiftboard_id=? WHERE LOWER(email)=LOWER(?)`,
          [shiftboardId, email]
        );
      }
    } catch (offbookErr) {
      console.warn(
        "off-book SAP link skipped:",
        offbookErr instanceof Error ? offbookErr.message : offbookErr
      );
    }

    // #848: excluded from logging in
    if (await hasRole(shiftboardId, ROLE_NO_LOGIN_ID)) {
      return res.redirect("/sign-in?error=please_contact_Census");
    }

    // build the account response (same shape as passcode sign-in)
    const account = await buildAccountResponse(shiftboardId);
    if (!account) {
      return res.redirect("/sign-in?error=account_error");
    }

    // hotfix 2026-05-06: set the server-side session cookie so the
    // middleware (and API guards) recognize this user as authenticated.
    // Installed-PWA logins get a long-lived session ("stay signed in until I
    // log out"). Passcode sign-in never reaches this path, so shared tablets
    // keep their short session.
    res.setHeader("Set-Cookie", buildSessionCookie(shiftboardId, isPwa));

    // encode account data for client-side session hydration
    const accountData = encodeURIComponent(JSON.stringify(account));
    const redirectPath = safeReturnTo(returnTo, shiftboardId);

    return res.redirect(
      `/auth/complete?data=${accountData}&returnTo=${encodeURIComponent(redirectPath)}`
    );
  } catch (err) {
    console.error("OAuth callback error:", err);
    // Surface a short error string in the redirect so the user/admin can
    // see what failed without having to grep server logs. Truncate hard
    // to keep the URL short and to avoid leaking long server traces.
    const detail = err instanceof Error ? err.message : String(err);
    const safeDetail = detail.replace(/[\r\n]+/g, " ").slice(0, 160);
    return res.redirect(
      `/sign-in?error=${encodeURIComponent(`callback_failed: ${safeDetail}`)}`
    );
  }
};

export default oktaCallback;
