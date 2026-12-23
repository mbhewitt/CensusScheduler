import assert from "node:assert/strict";
import { after, test } from "node:test";

process.env.SESSION_SECRET ??= "test-secret";
process.env.NEXT_PUBLIC_OKTA_ENABLED = "true";
process.env.OKTA_ISSUER ??= "https://okta.test";

import type { NextApiRequest, NextApiResponse } from "next";

import { pool } from "../../lib/database";
import { buildDeviceCookie } from "../../src/lib/device";
import { buildSessionCookie } from "../../src/lib/session";
import oktaCallback from "../../src/pages/api/auth/okta/callback";
import signIn from "../../src/pages/api/sign-in";
import account from "../../src/pages/api/volunteers/account";
import ownPasscode from "../../src/pages/api/volunteers/[shiftboardId]/account/passcode";

const SIGNED_UP = "e2e-adopt-signup@test.local";
const IMPORTED = "e2e-adopt-imported@test.local";
const IMPORTED_ID = 9_061_001;
// the same person's newer Shiftboard email, and their Shiftboard id
const NEWER = "e2e-adopt-newer@test.local";
const SHIFTBOARD_ID = 9_061_002;

const clean = async () => {
  await pool.query("DELETE FROM op_volunteers WHERE email IN (?, ?, ?)", [
    SIGNED_UP,
    IMPORTED,
    NEWER,
  ]);
  // sb_pinfo is an ETL mirror, not in the app schema: minimal stand-in
  await pool.query(
    "CREATE TABLE IF NOT EXISTS sb_pinfo (shiftboard_id BIGINT, email VARCHAR(255), valid_from DATETIME, valid_to DATETIME)"
  );
  await pool.query("DELETE FROM sb_pinfo WHERE email IN (?, ?)", [
    SIGNED_UP,
    NEWER,
  ]);
};
after(async () => {
  await clean();
  await pool.end();
});

// call an API handler in process; returns status, JSON body, redirect target
const call = async (
  handler: (req: NextApiRequest, res: NextApiResponse) => unknown,
  req: object
) => {
  const out = {
    body: undefined as { shiftboardId?: number } | undefined,
    location: "",
    status: 200,
  };
  const res = {
    json: (body: { shiftboardId?: number }) => ((out.body = body), res),
    redirect: (location: string) => ((out.location = location), res),
    setHeader: () => res,
    status: (status: number) => ((out.status = status), res),
  };
  await handler(
    { cookies: {}, headers: {}, query: {}, ...req } as NextApiRequest,
    res as unknown as NextApiResponse
  );
  return out;
};

// Okta answers for this email
const oktaSignIn = async (email: string, sub: string) => {
  globalThis.fetch = async (url) =>
    Response.json(
      String(url).endsWith("/v1/token")
        ? { access_token: "t" }
        : { email, given_name: "Ada", name: "Ada Adopt", sub }
    );
  const out = await call(oktaCallback, {
    cookies: {
      oauth_state: JSON.stringify({ codeVerifier: "v", state: "s" }),
    },
    method: "GET",
    query: { code: "c", state: "s" },
  });
  assert.match(out.location, /^\/auth\/complete/);
};

const cookieOf = (setCookie: string) => {
  const [name, value] = setCookie.split(";")[0].split("=");
  return { [name]: value };
};

const passcodeSignIn = async (shiftboardId: number, passcode: string) => {
  const out = await call(signIn, {
    body: JSON.stringify({ passcode, shiftboardId }),
    cookies: cookieOf(buildDeviceCookie("e2e")),
    method: "POST",
  });
  return out.status;
};

// someone makes a sign-up account with this email and passcode 4321
const signUp = async () => {
  const created = await call(account, {
    cookies: cookieOf(buildDeviceCookie("e2e")),
    body: JSON.stringify({
      email: SIGNED_UP,
      passcodeCreate: "4321",
      playaName: "Ada",
      worldName: "Ada Adopt",
    }),
    method: "POST",
  });
  assert.equal(created.status, 201);
  return Number(created.body?.shiftboardId);
};

test("an Okta sign-in that adopts a sign-up account clears its passcode", async () => {
  await clean();
  const id = await signUp();
  assert.equal(await passcodeSignIn(id, "4321"), 200);

  await oktaSignIn(SIGNED_UP, "e2e-adopt-1");
  assert.equal(await passcodeSignIn(id, "4321"), 404);

  // the owner, signed in with their Burner Profile, sets a new one from their
  // account page, and the next Burner Profile sign-in leaves it alone
  const set = await call(ownPasscode, {
    body: JSON.stringify({ passcode: "8765" }),
    cookies: cookieOf(buildSessionCookie(id)),
    method: "PATCH",
    query: { shiftboardId: String(id) },
  });
  assert.equal(set.status, 200);
  await oktaSignIn(SIGNED_UP, "e2e-adopt-1");
  assert.equal(await passcodeSignIn(id, "8765"), 200);
});

test("an imported account keeps its passcode when Okta adopts it", async () => {
  await pool.query(
    `INSERT INTO op_volunteers
      (changed_by, shiftboard_id, playa_name, world_name, email, passcode, create_volunteer, delete_volunteer)
    VALUES (NULL, ?, 'Imp', 'Imp Orted', ?, '1234', false, false)`,
    [IMPORTED_ID, IMPORTED]
  );
  await oktaSignIn(IMPORTED, "e2e-adopt-2");
  assert.equal(await passcodeSignIn(IMPORTED_ID, "1234"), 200);
});

// #780: before any Okta sign-in, the id reconcile job (and a migration) can move
// a sign-up account to its Shiftboard id and stop marking it as new
test("a sign-up account no longer marked new still loses its passcode", async () => {
  // adopted by the email on the account, then by a newer Shiftboard email
  for (const email of [SIGNED_UP, NEWER]) {
    await clean();
    const id = await signUp();
    await pool.query(
      "UPDATE op_volunteers SET shiftboard_id=?, create_volunteer=false WHERE shiftboard_id=?",
      [SHIFTBOARD_ID, id]
    );
    await pool.query(
      "INSERT INTO sb_pinfo (shiftboard_id, email, valid_from) VALUES (?, ?, NOW())",
      [SHIFTBOARD_ID, email]
    );
    assert.equal(await passcodeSignIn(SHIFTBOARD_ID, "4321"), 200);

    await oktaSignIn(email, `e2e-adopt-${email}`);
    assert.equal(await passcodeSignIn(SHIFTBOARD_ID, "4321"), 404, email);
  }
});
