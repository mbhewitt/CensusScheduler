import assert from "node:assert/strict";
import { after, before, test } from "node:test";

process.env.SESSION_SECRET ??= "test-secret";
process.env.PUMPKIN_SECRET ??= "test-pumpkin-secret";

import type { RowDataPacket } from "mysql2";

import { pool } from "../../lib/database";
import { mintActingAsToken, sha256Hex } from "../../src/lib/actingAs";
import { buildSessionCookie } from "../../src/lib/session";
import handler from "../../src/pages/api/volunteers/[shiftboardId]/account";

// #209: DELETE /api/volunteers/{id}/account. The e2e build is on playa, where
// it always refuses, so the off-playa path is covered here.
const ME = 9_064_001;
const OTHER = 9_064_002;

const exists = async (id: number) =>
  (
    await pool.query<RowDataPacket[]>(
      "SELECT 1 FROM op_volunteers WHERE shiftboard_id = ?",
      [id]
    )
  )[0].length === 1;

const cleanUp = async () => {
  for (const table of ["op_account_erasures", "op_volunteers"])
    await pool.query(`DELETE FROM ${table} WHERE shiftboard_id IN (?)`, [
      [ME, OTHER],
    ]);
};

const del = async (
  id: number,
  { authorization, body = { confirm: "DELETE" } as object } = {} as {
    authorization?: string;
    body?: object;
  }
) => {
  const cookie = buildSessionCookie(ME).split(";")[0];
  let status = 0;
  const res = {
    json: () => res,
    setHeader: () => res,
    status: (s: number) => ((status = s), res),
  };
  await handler(
    {
      body: JSON.stringify(body),
      cookies: { "census-session": cookie.slice(cookie.indexOf("=") + 1) },
      headers: authorization ? { authorization } : {},
      method: "DELETE",
      query: { shiftboardId: String(id) },
      url: `/api/volunteers/${id}/account`,
    } as never,
    res as never
  );
  return status;
};

before(async () => {
  await cleanUp();
  for (const id of [ME, OTHER])
    await pool.query(
      "INSERT INTO op_volunteers (shiftboard_id, playa_name, create_volunteer) VALUES (?, 'Delete test', 1)",
      [id]
    );
});

after(async () => {
  delete process.env.NEXT_PUBLIC_PIN_ENABLED;
  await cleanUp();
  await pool.end();
});

test("refused on playa, for someone else, and without the confirmation", async () => {
  process.env.NEXT_PUBLIC_PIN_ENABLED = "true";
  assert.equal(await del(ME), 403);
  process.env.NEXT_PUBLIC_PIN_ENABLED = "false";
  assert.equal(await del(OTHER), 403);
  assert.equal(await del(ME, { body: {} }), 400);
  // a bot acting for the person can't do it, even with a good token
  const token = await mintActingAsToken(
    {
      bodySha256: await sha256Hex(JSON.stringify({ confirm: "DELETE" })),
      exp: Date.now() + 30_000,
      method: "DELETE",
      nonce: `account-delete-${Date.now()}-nonce`,
      path: `/api/volunteers/${ME}/account`,
      shiftboardId: ME,
    },
    process.env.PUMPKIN_SECRET as string
  );
  assert.equal(await del(ME, { authorization: `Bearer ${token}` }), 403);
  assert.equal(await exists(ME), true);
  assert.equal(await exists(OTHER), true);
});

test("your own account, off playa, is erased and the session ends", async () => {
  process.env.NEXT_PUBLIC_PIN_ENABLED = "false";
  assert.equal(await del(ME), 200);
  assert.equal(await exists(ME), false);
  assert.equal(await exists(OTHER), true);
  assert.equal(await del(ME), 401);
});
