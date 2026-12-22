import type { NextApiRequest, NextApiResponse } from "next";

import {
  CALENDAR_REMINDER,
  FORM_INVITE,
  REMINDERS,
  runEmailRule,
} from "@/lib/emailRules";
import { runShiftLeadNudge } from "@/lib/shiftLeadNudge";
import { dueReleases } from "@/lib/shiftRelease";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

export interface IResEmailDue {
  due: { category: string; n: number; unit: string }[];
}

// the senders' own queries, run without sending
const DUE: { category: string; count: () => Promise<number>; unit: string }[] =
  [
    ...[CALENDAR_REMINDER, FORM_INVITE, ...REMINDERS].map((rule) => ({
      category: rule.category,
      count: () => runEmailRule(rule, { dryRun: true }),
      unit: rule.unit,
    })),
    {
      category: "shift-lead-nudge",
      count: async () =>
        (await runShiftLeadNudge(pool, { dryRun: true })).nudged.length,
      unit: "shifts",
    },
    {
      category: "shift-release",
      count: async () => (await dueReleases()).length,
      unit: "announcements",
    },
  ];

// GET /api/emails/due (#757), Admin only: what would go out right now, to how
// many. Sends and writes nothing.
const due = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  return res.status(200).json({
    due: await Promise.all(
      DUE.map(async ({ category, count, unit }) => ({
        category,
        n: await count(),
        unit,
      }))
    ),
  } satisfies IResEmailDue);
};

export default withSuperAdmin(due);
