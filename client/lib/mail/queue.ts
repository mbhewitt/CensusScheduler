import type { Pool } from "mysql2/promise";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { nextAttemptDelaySeconds } from "./backoff";
import type { EmailRow, EnqueueArgs, MailConfig } from "./types";

// Kept local to the mail layer so queue.ts has no dep on src/constants.ts
// (which is React-side). Must stay in sync with
// ROLE_EMAIL_UNSUBSCRIBED_ID in client/src/constants.ts and the seed in
// migrations/003_email_unsubscribed_role.sql.
const ROLE_EMAIL_UNSUBSCRIBED_ID = 2000020;
// ROLE_DO_NOT_CONTACT_ID (#848, migration 031)
const ROLE_DO_NOT_CONTACT_ID = 2000043;

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

function joinAddrs(v: string | string[] | undefined): string | null {
  if (v === undefined) return null;
  if (Array.isArray(v)) return v.join(", ");
  return v;
}

async function isUnsubscribed(
  pool: Pool,
  shiftboardId: number
): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1
       FROM op_volunteer_roles
      WHERE shiftboard_id = ?
        AND role_id = ?
        AND add_role = true
        AND remove_role = false
      LIMIT 1`,
    [shiftboardId, ROLE_EMAIL_UNSUBSCRIBED_ID]
  );
  return rows.length > 0;
}

const addrOf = (a: string) =>
  (/<([^>]+)>/.exec(a)?.[1] ?? a).trim().toLowerCase();

// #848: DoNotContact drops a person from EVERY email, whether the caller
// passed recipientShiftboardId or only addresses. Returns the address list
// with them removed ("" if nobody is left).
async function withoutDoNotContact(
  pool: Pool,
  addrs: string | null,
  shiftboardId: number | undefined
): Promise<string | null> {
  if (!addrs) return addrs;
  const list = addrs
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean);
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT LOWER(TRIM(v.email)) AS email, v.shiftboard_id
       FROM op_volunteers v
       JOIN op_volunteer_roles vr
         ON vr.shiftboard_id = v.shiftboard_id
        AND vr.role_id = ?
        AND vr.remove_role = false
      WHERE LOWER(TRIM(v.email)) IN (?) OR v.shiftboard_id = ?`,
    [ROLE_DO_NOT_CONTACT_ID, list.map(addrOf), shiftboardId ?? 0]
  );
  if (rows.some((r) => r.shiftboard_id === shiftboardId)) return "";
  const blocked = new Set(rows.map((r) => r.email));
  return list.filter((a) => !blocked.has(addrOf(a))).join(", ");
}

function appendUnsubscribeFooter(
  bodyText: string,
  bodyHtml: string | undefined,
  unsubscribeUrl: string
): { bodyText: string; bodyHtml: string | undefined } {
  const text = `${bodyText}\n\n— — —\nDon't want these emails? Click here to unsubscribe:\n${unsubscribeUrl}\n`;
  const html =
    bodyHtml === undefined
      ? undefined
      : `${bodyHtml}\n<hr>\n<p style="color:#666;font-size:12px;">Don't want these emails? <a href="${unsubscribeUrl}">Click here to unsubscribe</a>.</p>`;
  return { bodyText: text, bodyHtml: html };
}

export async function enqueueEmail(
  pool: Pool,
  config: MailConfig,
  args: EnqueueArgs
): Promise<{ id: number; skipped?: boolean }> {
  if (!joinAddrs(args.to)) throw new Error("enqueueEmail: `to` is required");
  const to = await withoutDoNotContact(
    pool,
    joinAddrs(args.to),
    args.recipientShiftboardId ?? undefined
  );
  if (!to) return { id: 0, skipped: true };
  const cc = await withoutDoNotContact(pool, joinAddrs(args.cc), undefined);

  let bodyText = args.bodyText;
  let bodyHtml = args.bodyHtml;

  if (args.recipientShiftboardId != null) {
    if (await isUnsubscribed(pool, args.recipientShiftboardId)) {
      return { id: 0, skipped: true };
    }
    const unsubUrl = `${APP_BASE_URL}/unsubscribe`;
    ({ bodyText, bodyHtml } = appendUnsubscribeFooter(
      bodyText,
      bodyHtml,
      unsubUrl
    ));
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO op_email_queue
      (\`to\`, cc, reply_to, \`from\`, subject, body_text, body_html,
       ics_attachment, ics_filename, attachment, attachment_filename, category,
       dedupe_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      to,
      cc || null,
      args.replyTo ?? config.defaultReplyTo,
      config.from,
      args.subject,
      bodyText,
      bodyHtml ?? null,
      args.ics?.content ?? null,
      args.ics?.filename ?? null,
      args.attachment?.content ?? null,
      args.attachment?.filename ?? null,
      args.category,
      args.dedupeKey ?? null,
    ]
  );
  return { id: result.insertId };
}

// Mark every still-queued row with this dedupe_key + recipient as
// "sent" without actually sending (sent_at stays empty: nothing went out,
// so it does not count against the send limits). Returns the count of rows
// superseded. Per Mew (#391): a volunteer adds-then-removes themselves
// from a shift before the assignment email has actually shipped — both
// the queued add (and the upcoming remove) are noise. The caller's
// pattern is:
//
//   const superseded = await supersedeQueuedByDedupeKey(pool, key, to);
//   if (superseded > 0) return;                  // collapsed pair
//   await enqueueEmail({ ... });                // ship removal
//
// Matching on (dedupe_key, `to`) so producers from different recipients
// can't accidentally collide if they happen to pick the same key
// scheme.
export async function supersedeQueuedByDedupeKey(
  pool: Pool,
  dedupeKey: string,
  to: string
): Promise<number> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE op_email_queue
        SET state='sent',
            last_error='superseded by paired enqueue'
      WHERE dedupe_key = ?
        AND \`to\` = ?
        AND state = 'queued'`,
    [dedupeKey, to]
  );
  return result.affectedRows;
}

interface QueueRowPacket extends RowDataPacket {
  id: number;
  to: string;
  cc: string | null;
  reply_to: string;
  from: string;
  subject: string;
  body_text: string;
  body_html: string | null;
  ics_attachment: Buffer | null;
  ics_filename: string | null;
  attachment: Buffer | null;
  attachment_filename: string | null;
  category: string;
  attempts: number;
  state: EmailRow["state"];
}

// Pick the oldest due `queued` row and atomically flip it to `sending`.
// Returns null when nothing is due.
//
// Atomicity: relies on a transaction with FOR UPDATE so two worker ticks
// (e.g. across multi-instance deployment, or overlapping ticks if a send
// runs longer than the interval) can't grab the same row twice. The
// per-tick lock window is tiny — just the SELECT + UPDATE round-trip.
export async function claimNextDue(pool: Pool): Promise<EmailRow | null> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute<QueueRowPacket[]>(
      `SELECT id, \`to\`, cc, reply_to, \`from\`, subject, body_text, body_html,
              ics_attachment, ics_filename, attachment, attachment_filename,
              category, attempts, state
         FROM op_email_queue
        WHERE state = 'queued' AND next_attempt_at <= NOW()
        ORDER BY next_attempt_at ASC, id ASC
        LIMIT 1
        FOR UPDATE`
    );
    if (rows.length === 0) {
      await conn.commit();
      return null;
    }
    const r = rows[0];
    await conn.execute(`UPDATE op_email_queue SET state='sending' WHERE id=?`, [
      r.id,
    ]);
    await conn.commit();
    return {
      id: r.id,
      to: r.to,
      cc: r.cc,
      replyTo: r.reply_to,
      from: r.from,
      subject: r.subject,
      bodyText: r.body_text,
      bodyHtml: r.body_html,
      ics:
        r.ics_attachment && r.ics_filename
          ? { filename: r.ics_filename, content: r.ics_attachment }
          : null,
      attachment:
        r.attachment && r.attachment_filename
          ? { filename: r.attachment_filename, content: r.attachment }
          : null,
      category: r.category,
      attempts: r.attempts,
      state: r.state,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function markSent(pool: Pool, id: number): Promise<void> {
  await pool.execute(
    `UPDATE op_email_queue
        SET state='sent', sent_at=NOW(), attempts=attempts+1, last_error=NULL
      WHERE id=?`,
    [id]
  );
}

export async function markTransientFailure(
  pool: Pool,
  id: number,
  attempts: number,
  reason: string
): Promise<void> {
  const delay = nextAttemptDelaySeconds(attempts + 1);
  await pool.execute(
    `UPDATE op_email_queue
        SET state='queued',
            attempts=attempts+1,
            next_attempt_at=DATE_ADD(NOW(), INTERVAL ? SECOND),
            last_error=?
      WHERE id=?`,
    [delay, reason, id]
  );
}

export async function markDead(
  pool: Pool,
  id: number,
  reason: string
): Promise<void> {
  await pool.execute(
    `UPDATE op_email_queue
        SET state='dead', attempts=attempts+1, last_error=?
      WHERE id=?`,
    [reason, id]
  );
}

// True if `to` is the address of a volunteer whose email is flagged as
// bouncing (op_volunteers.email_bounced_at, #785). Fails open: a DB error
// (e.g. a box where migration 017 hasn't run) must not strand the claimed row.
// ponytail: exact single-address match only; a multi-recipient `to` is never
// blocked. Strip the bad address out of the list if that ever matters.
export async function isBounced(pool: Pool, to: string): Promise<boolean> {
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT 1
         FROM op_volunteers
        WHERE email_bounced_at IS NOT NULL
          AND LOWER(email) = LOWER(?)
        LIMIT 1`,
      [to.trim()]
    );
    return rows.length > 0;
  } catch (err) {
    console.error("[mail:queue] isBounced check failed, sending anyway:", err);
    return false;
  }
}

interface CountPacket extends RowDataPacket {
  n: number;
}

export async function recentSentCount(
  pool: Pool,
  withinSeconds: number
): Promise<number> {
  const [rows] = await pool.execute<CountPacket[]>(
    `SELECT COUNT(*) AS n
       FROM op_email_queue
      WHERE state='sent' AND sent_at > DATE_SUB(NOW(), INTERVAL ? SECOND)`,
    [withinSeconds]
  );
  return rows[0]?.n ?? 0;
}
