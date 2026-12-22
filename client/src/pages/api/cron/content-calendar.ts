import type { NextApiRequest, NextApiResponse } from "next";

import { sendCalendarReminders } from "@/lib/contentCalendar";

// #850: daily reminders to content owners (lib/contentCalendar). Hit once a
// day by the prod crontab. POST, Authorization: Bearer <CRON_SECRET>;
// ?dryRun=1 counts without sending.
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`)
    return res.status(401).json({ statusCode: 401, message: "Unauthorized" });
  if (req.method !== "POST")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  const result = await sendCalendarReminders({
    dryRun: req.query.dryRun === "1",
  });
  return res.status(200).json({ statusCode: 200, ...result });
}
