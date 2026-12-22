import crypto from "node:crypto";

import type { Pool } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

// UX-23: the signed link in an email that unsubscribes without sign-in. The
// token is single purpose (its own HMAC key, so it is never a session) and can
// do one thing: put this account on the email opt-out list, while the account
// still has the address the mail went to. No expiry: the link in an old email
// must keep working. Rotating SESSION_SECRET voids every link; a void or
// missing token leaves the sign-in route.

const sign = (shiftboardId: number, email: string) =>
  crypto
    .createHmac("sha256", `${process.env.SESSION_SECRET}:unsubscribe`)
    .update(`${shiftboardId}\n${email.trim().toLowerCase()}`)
    .digest("base64url");

export const unsubscribeToken = (shiftboardId: number, email: string) =>
  `${shiftboardId}.${sign(shiftboardId, email)}`;

// the account a well-formed token names; the signature is checked separately
export const tokenShiftboardId = (token: unknown): null | number => {
  const id =
    typeof token === "string" && /^([1-9]\d{0,14})\.[\w-]{43}$/.exec(token)?.[1];
  return id ? Number(id) : null;
};

export const tokenMatches = (
  token: string,
  shiftboardId: number,
  email: string
) => {
  const a = Buffer.from(token);
  const b = Buffer.from(unsubscribeToken(shiftboardId, email));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

export async function accountForToken(
  pool: Pool,
  token: unknown
): Promise<null | { email: string; shiftboardId: number }> {
  const shiftboardId = tokenShiftboardId(token);
  if (!shiftboardId || !process.env.SESSION_SECRET) return null;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT email FROM op_volunteers
     WHERE shiftboard_id = ? AND NOT delete_volunteer`,
    [shiftboardId]
  );
  const email: string | undefined = rows[0]?.email;
  return email && tokenMatches(token as string, shiftboardId, email)
    ? { email, shiftboardId }
    : null;
}

// Swap the bare /unsubscribe link in a mail to one person for that person's
// signed link. Left bare (sign-in) when the address is not exactly one account.
export async function signUnsubscribeLinks(
  pool: Pool,
  {
    address,
    bodies,
    plainUrl,
    shiftboardId,
  }: {
    address: string;
    bodies: (string | undefined)[];
    plainUrl: string;
    shiftboardId?: number;
  }
): Promise<(string | undefined)[]> {
  if (!process.env.SESSION_SECRET || !bodies.some((b) => b?.includes(plainUrl)))
    return bodies;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id, email FROM op_volunteers
     WHERE NOT delete_volunteer AND LOWER(TRIM(email)) = ?`,
    [address]
  );
  const mine =
    shiftboardId === undefined
      ? rows.length === 1 && rows[0]
      : rows.find((r) => Number(r.shiftboard_id) === shiftboardId);
  if (!mine) return bodies;
  const url = `${plainUrl}?t=${unsubscribeToken(Number(mine.shiftboard_id), mine.email)}`;
  // the exact link only, never a longer path or one that has a query already
  const bare = new RegExp(
    // a sentence may end right after the link, so "." only counts before a word
    `${plainUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w/?#-]|\\.\\w)`,
    "g"
  );
  return bodies.map((b) => b?.replace(bare, url));
}
