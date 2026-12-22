import assert from "node:assert/strict";
import crypto from "node:crypto";
import { test } from "node:test";

import type { Pool } from "mysql2/promise";

import {
  accountForToken,
  signUnsubscribeLinks,
  tokenMatches,
  tokenShiftboardId,
  unsubscribeToken,
} from "../../lib/mail/unsubscribe";

process.env.SESSION_SECRET = "unit-test-secret";
const ID = 9_000_001;
const EMAIL = "e2e-unsub@example.invalid";
const PLAIN = "https://census.example.invalid/unsubscribe";

// one account, id ID, at EMAIL
const pool = (rows = [{ email: EMAIL, shiftboard_id: ID }]) =>
  ({ query: async () => [rows] }) as unknown as Pool;

test("a token matches its own account and address only", async () => {
  const token = unsubscribeToken(ID, EMAIL);
  assert.equal(tokenShiftboardId(token), ID);
  assert.ok(tokenMatches(token, ID, ` ${EMAIL.toUpperCase()} `));
  assert.ok(!tokenMatches(token, ID + 1, EMAIL));
  assert.ok(!tokenMatches(token, ID, "other@example.invalid"));
  assert.deepEqual(await accountForToken(pool(), token), {
    email: EMAIL,
    shiftboardId: ID,
  });
});

test("altered, forged and malformed tokens are refused", async () => {
  const token = unsubscribeToken(ID, EMAIL);
  const [, mac] = token.split(".");
  const flipped = (mac[0] === "A" ? "B" : "A") + mac.slice(1);
  const forge = (key: string, input: string) =>
    `${ID}.${crypto.createHmac("sha256", key).update(input).digest("base64url")}`;
  for (const bad of [
    `${ID}.${flipped}`,
    `${ID + 1}.${mac}`,
    `${token}A`,
    token.slice(0, -1),
    // wrong secret, and the session key (no purpose suffix)
    forge("guess:unsubscribe", `${ID}\n${EMAIL}`),
    forge("unit-test-secret", `${ID}\n${EMAIL}`),
    `0.${mac}`,
    `${ID}`,
    "",
    [token, token],
    undefined,
  ]) {
    assert.equal(await accountForToken(pool(), bad), null, String(bad));
  }
});

test("only the bare link to a single known address is signed", async () => {
  const sign = (bodies: string[], extra = {}, rows?: []) =>
    signUnsubscribeLinks(pool(rows), {
      address: EMAIL,
      bodies,
      plainUrl: PLAIN,
      ...extra,
    });
  const url = `${PLAIN}?t=${unsubscribeToken(ID, EMAIL)}`;
  assert.deepEqual(await sign([`go: ${PLAIN}\n`, `<a href="${PLAIN}">x</a>`]), [
    `go: ${url}\n`,
    `<a href="${url}">x</a>`,
  ]);
  assert.deepEqual(await sign([`see ${PLAIN}.`]), [`see ${url}.`]);
  // longer paths and links that already have a query are left alone
  const other = `${PLAIN}-help ${PLAIN}.html ${PLAIN}/x ${PLAIN}?a=1`;
  assert.deepEqual(await sign([other]), [other]);
  // nobody, or a different account than the recipient: left for sign-in
  assert.deepEqual(await sign([PLAIN], {}, []), [PLAIN]);
  assert.deepEqual(await sign([PLAIN], { shiftboardId: ID + 1 }), [PLAIN]);
});
