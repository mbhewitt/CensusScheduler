import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { enqueueEmail } from "lib/mail";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";
import { BURN_YEAR } from "@/lib/burnYear";
import { emailText } from "@/lib/emailTemplates";

// Shift release date (#869). Times are Pacific wall clock; the DB clock is UTC.
const NOW_PT = "CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')";

// Publishing windows (#869, Mew 2026-11-29 option A). For a shift row
// (aliases: st = op_shift_times, sn = op_shift_name), the windows covering it:
// all on-playa shifts from embargo_from, or one shift type (off-playa too).
// #1057 item 9: and only to the end of that burn year, so one event's window
// doesn't hide (or hold back) the next one's shifts.
const COVERS = `(r.shift_name_id = sn.shift_name_id
    OR (r.shift_name_id IS NULL AND sn.off_playa = false))
  AND DATE(st.start_time) >= r.embargo_from
  AND ${BURN_YEAR("DATE(st.start_time)")} = ${BURN_YEAR("r.embargo_from")}`;

// The Pacific time it opens if a window hasn't opened yet, else NULL.
// Used by /api/shifts (hide from non-admins) and checkShiftAdd (refuse
// non-admin sign-ups), so a direct link or Pumpkin can't get around it.
export const EMBARGOED_UNTIL_SQL = `(SELECT MAX(r.release_at)
  FROM op_shift_release r
  WHERE ${COVERS} AND r.release_at > ${NOW_PT})`;

// 1 if a window covering it has closed ("shift closes it is hidden"), else 0.
export const PUBLISH_CLOSED_SQL = `EXISTS (SELECT 1 FROM op_shift_release r
  WHERE ${COVERS} AND r.close_at <= ${NOW_PT})`;

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";
const DISCORD_WEBHOOK_URL =
  process.env.SHIFT_RELEASE_DISCORD_WEBHOOK_URL?.trim() || null;
const LIST_EMAIL = process.env.SHIFT_RELEASE_LIST_EMAIL?.trim() || null;

// Announce each release once when it opens: a Discord post (webhook) and one
// email to the mailing list (Mew: the list, not per-person mail; the queue is
// capped at 150/day). Either channel is skipped when its env var is unset.
// Only releases that opened in the last day, so creating one in the past
// doesn't announce it.
async function announceDueReleases() {
  const [due] = await pool.query<RowDataPacket[]>(
    `SELECT r.release_id, YEAR(r.embargo_from) AS year, sn.shift_name
     FROM op_shift_release r
     LEFT JOIN op_shift_name sn ON sn.shift_name_id = r.shift_name_id
     WHERE announced_at IS NULL
       AND release_at <= ${NOW_PT}
       AND release_at > ${NOW_PT} - INTERVAL 1 DAY`
  );
  for (const { release_id: id, shift_name: name, year } of due) {
    const [claim] = await pool.query<ResultSetHeader>(
      `UPDATE op_shift_release SET changed_by = ${actor()}, announced_at = NOW() WHERE release_id = ? AND announced_at IS NULL`,
      [id]
    );
    if (claim.affectedRows !== 1) continue;
    // the same text goes to Discord and the list (editable on /emails, #795)
    const { bodyText: text, subject } = await emailText(
      pool,
      "email.shift-release",
      {
        link: `${APP_BASE_URL}/shifts`,
        what: name ? `${name} shifts` : "volunteer shifts",
        year: String(year),
      }
    );
    if (DISCORD_WEBHOOK_URL) {
      try {
        await fetch(DISCORD_WEBHOOK_URL, {
          body: JSON.stringify({ content: text }),
          headers: { "Content-Type": "application/json" },
          method: "POST",
        });
      } catch (err) {
        console.error(`[shift-release] Discord post failed for ${id}:`, err);
      }
    }
    if (LIST_EMAIL) {
      try {
        await enqueueEmail({
          bodyText: text,
          category: "shift-release",
          subject,
          to: LIST_EMAIL,
        });
      } catch (err) {
        console.error(`[shift-release] list email failed for ${id}:`, err);
      }
    }
    console.info(
      `[shift-release] announced release ${id} (discord=${Boolean(DISCORD_WEBHOOK_URL)} list=${Boolean(LIST_EMAIL)})`
    );
  }
}

export function startShiftReleaseAnnouncer() {
  setInterval(() => {
    announceDueReleases().catch((err) =>
      console.error("[shift-release] check failed:", err)
    );
  }, 60_000).unref();
}
