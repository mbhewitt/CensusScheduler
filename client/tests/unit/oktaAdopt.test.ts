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

const clean = () =>
  pool.query("DELETE FROM op_volunteers WHERE email IN (?, ?)", [
    SIGNED_UP,
    IMPORTED,
  ]);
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

test("an Okta sign-in that adopts a sign-up account clears its passcode", async () => {
  await clean();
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
  const id = Number(created.body?.shiftboardId);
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
