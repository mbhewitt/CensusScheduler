import type { Pool, RowDataPacket } from "mysql2/promise";

import { emailText } from "@/lib/emailTemplates";
import type { enqueueEmail } from "lib/mail";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// #752: welcome someone whose account was just created by signing in. The prod
// ETL welcomes skip anyone who already has one of these categories this year,
// and this skips anyone they got to first, so nobody is welcomed twice.
// "Off-season" is the ETL's rule: today is past the last date on the calendar.
export async function sendWelcomeEmail(
  pool: Pool,
  enqueue: typeof enqueueEmail,
  volunteer: { email: string; name: string; shiftboardId: number }
): Promise<void> {
  const [already] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_email_queue
     WHERE \`to\` = ? AND category IN ('welcome', 'welcome-back', 'offseason-welcome')
       AND YEAR(enqueued_at) = YEAR(NOW())
     LIMIT 1`,
    [volunteer.email]
  );
  if (already.length) return;

  const [[season]] = await pool.query<RowDataPacket[]>(
    `SELECT today > (SELECT MAX(date) FROM op_dates WHERE delete_date = false)
         AS off_season,
       IF(MONTH(today) >= 9, YEAR(today) + 1, YEAR(today)) AS next_year
     FROM (SELECT DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')) AS today) t`
  );
  const offSeason = Boolean(season?.off_season);
  const { bodyText, subject } = await emailText(
    pool,
    offSeason ? "email.welcome.offseason-login" : "email.welcome.app",
    {
      link: APP_BASE_URL,
      name: volunteer.name,
      unsubscribe: `${APP_BASE_URL}/unsubscribe`,
      year: String(season?.next_year ?? ""),
    }
  );
  await enqueue({
    to: volunteer.email,
    subject,
    bodyText,
    category: offSeason ? "offseason-welcome" : "welcome",
    // the off-season text carries its own unsubscribe lines
    recipientShiftboardId: offSeason ? undefined : volunteer.shiftboardId,
  });
}
