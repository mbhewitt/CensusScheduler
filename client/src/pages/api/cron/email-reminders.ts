import type { NextApiRequest, NextApiResponse } from "next";

import { isOff } from "@/lib/emailCatalog";
import { REMINDERS, runEmailRule } from "@/lib/emailRules";
import { withSystem } from "@/lib/actor";

// #753: the daily reminders, each only if switched on (lib/emailRules). Hit
// once a day by the prod crontab. POST, Authorization: Bearer <CRON_SECRET>;
// ?dryRun=1 counts every one, on or off, and queues nothing.
const reminders = async (req: NextApiRequest, res: NextApiResponse) => {
  const dryRun = req.query.dryRun === "1";
  const results = [];
  for (const rule of REMINDERS) {
    const off = isOff(rule);
    const due = off && !dryRun ? 0 : await runEmailRule(rule, { dryRun });
    results.push({ category: rule.category, due, off });
  }
  return res.status(200).json({ dryRun, results, statusCode: 200 });
};

export default withSystem("email-queue", reminders);
