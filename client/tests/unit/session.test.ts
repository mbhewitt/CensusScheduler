import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import type { NextApiRequest, NextApiResponse } from "next";

import { buildDeviceCookie } from "../../src/lib/device";

// #467: who gets a session that renews with activity, and for how long.
process.env.SESSION_SECRET = "test-session-secret";
process.env.NEXT_PUBLIC_PIN_ENABLED = "false"; // off-playa build

const HOUR = 60 * 60 * 1000;
const ID = 9_056_001;

// imported late: the session length is fixed by the build env at import
const load = () => import("../../src/lib/session");

// "a=1; Path=/; ..." headers → the cookie jar the next request would send
const jar = (headers: string[]) =>
  Object.fromEntries(
    headers.map((h) => h.split(";")[0].split("=") as [string, string])
  );
const tablet = () => jar([buildDeviceCookie("test-device", "C-01")]);

const clock = (t: TestContext) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  return (ms: number) => t.mock.timers.tick(ms);
};

test("web sign-in: valid for 24h idle, refused after", async (t) => {
  const s = await load();
  const pass = clock(t);
  const cookies = jar(s.buildOktaSessionCookies(ID, false, {}));
  pass(23 * HOUR);
  assert.equal(s.readSessionFromCookies(cookies)?.shiftboardId, ID);
  pass(2 * HOUR);
  assert.equal(s.readSessionFromCookies(cookies), null);
});

test("web sign-in: activity moves the 24h forward", async (t) => {
  const s = await load();
  const pass = clock(t);
  let cookies = jar(s.buildOktaSessionCookies(ID, false, {}));
  for (let day = 0; day < 3; day++) {
    pass(23 * HOUR);
    const session = s.readSessionFromCookies(cookies);
    assert.ok(session);
    const renewed = s.renewedSessionCookie(session, cookies);
    assert.match(renewed!, /Max-Age=86400/);
    cookies = { ...cookies, ...jar([renewed!]) };
  }
  pass(25 * HOUR);
  assert.equal(s.readSessionFromCookies(cookies), null);
});

test("refused: the session cookie without the cookie sign-out clears", async () => {
  const s = await load();
  const cookies = jar(s.buildOktaSessionCookies(ID, false, {}));
  const session = s.readSessionFromCookies(cookies);
  assert.ok(session);
  // sign-out, then a renewal that was already in flight lands
  const revived = jar([s.renewedSessionCookie(session, cookies)!]);
  assert.equal(s.readSessionFromCookies(revived), null);
  // ...or lands on the next person's sign-in
  const next = jar(s.buildOktaSessionCookies(ID + 1, false, {}));
  assert.equal(s.readSessionFromCookies({ ...next, ...revived }), null);
  assert.deepEqual(jar(s.buildClearSessionCookies()), {
    "census-session": "",
    "census-session-id": "",
  });
});

test("passcode, tablet, PWA and on-playa sessions never renew", async (t) => {
  const s = await load();
  const renews = (cookies: Record<string, string>) => {
    const session = s.readSessionFromCookies(cookies);
    assert.ok(session);
    return s.renewedSessionCookie(session, cookies) !== null;
  };
  // passcode
  assert.equal(renews(jar([s.buildSessionCookie(ID)])), false);
  // Okta on a provisioned tablet
  const onTablet = s.buildOktaSessionCookies(ID, false, tablet());
  assert.equal(onTablet.length, 1);
  assert.equal(renews({ ...tablet(), ...jar(onTablet) }), false);
  // a web session on a browser that has since become a tablet
  const web = jar(s.buildOktaSessionCookies(ID, false, {}));
  assert.equal(renews({ ...web, ...tablet() }), false);
  // installed PWA: keeps its 400 days
  const pwa = s.buildOktaSessionCookies(ID, true, {});
  assert.match(pwa[0], /Max-Age=34560000/);
  assert.equal(renews(jar(pwa)), false);
  // on-playa build
  t.after(() => (process.env.NEXT_PUBLIC_PIN_ENABLED = "false"));
  process.env.NEXT_PUBLIC_PIN_ENABLED = "true";
  assert.equal(s.buildOktaSessionCookies(ID, false, {}).length, 1);
  assert.equal(renews(web), false);
});

test("GET /api/auth/session renews a live web session, not a dead one", async (t) => {
  const s = await load();
  const handler = (await import("../../src/pages/api/auth/session")).default;
  const call = async (cookies: Record<string, string>) => {
    let status = 0;
    let setCookie: string | undefined;
    const res = {
      setHeader: (_: string, v: string) => (setCookie = v),
      status(code: number) {
        status = code;
        return this;
      },
      json: () => undefined,
    };
    await handler(
      { method: "GET", cookies, headers: {} } as unknown as NextApiRequest,
      res as unknown as NextApiResponse
    );
    return { status, setCookie };
  };
  const pass = clock(t);
  const cookies = jar(s.buildOktaSessionCookies(ID, false, {}));
  const live = await call(cookies);
  assert.equal(live.status, 200);
  assert.ok(live.setCookie);
  pass(25 * HOUR);
  assert.deepEqual(await call(cookies), { status: 401, setCookie: undefined });
});
