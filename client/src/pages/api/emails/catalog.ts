import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { sendCalendarReminders } from "@/lib/contentCalendar";
import {
  EMAIL_CATALOG,
  type IEmailKind,
  matchesCategory,
  unlistedTemplates,
} from "@/lib/emailCatalog";
import { EMAIL_TEMPLATES, emailText } from "@/lib/emailTemplates";
import { sendFormInvites } from "@/lib/formInvites";
import { runShiftLeadNudge } from "@/lib/shiftLeadNudge";
import { dueReleases } from "@/lib/shiftRelease";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

export interface IEmailStats {
  failed: number;
  last: string | null; // Pacific date of the latest send
  recent: number; // sent in the last 30 days
  sent: number;
  waiting: number;
}

export interface IResEmailCatalog {
  kinds: (Omit<IEmailKind, "text"> & {
    // what the sender would pick up right now; null when nothing can wait
    due: { n: number; unit: string } | null;
    stats: IEmailStats;
    text: { body: string; subject: string; variant?: string }[];
  })[];
  unlisted: {
    categories: (IEmailStats & { category: string })[];
    templates: string[];
  };
}

// the senders' own queries, run without sending
const DUE: Record<string, { count: () => Promise<number>; unit: string }> = {
  "calendar-*": {
    count: async () => (await sendCalendarReminders({ dryRun: true })).due,
    unit: "reminders",
  },
  "form-invite:*": {
    count: () => sendFormInvites({}, { dryRun: true }),
    unit: "people",
  },
  "shift-lead-nudge": {
    count: async () =>
      (await runShiftLeadNudge(pool, { dryRun: true })).nudged.length,
    unit: "shifts",
  },
  "shift-release": {
    count: async () => (await dueReleases()).length,
    unit: "announcements",
  },
};

const NONE: IEmailStats = {
  failed: 0,
  last: null,
  recent: 0,
  sent: 0,
  waiting: 0,
};

const add = (a: IEmailStats, b: IEmailStats): IEmailStats => ({
  failed: a.failed + b.failed,
  last: [a.last, b.last].filter(Boolean).sort().pop() ?? null,
  recent: a.recent + b.recent,
  sent: a.sent + b.sent,
  waiting: a.waiting + b.waiting,
});

// GET /api/emails/catalog (#757/#761), Admin only. Sends and writes nothing.
const catalog = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT category,
      SUM(state = 'sent') AS sent,
      SUM(state = 'sent' AND sent_at > DATE_SUB(NOW(), INTERVAL 30 DAY)) AS recent,
      SUM(state IN ('queued', 'sending')) AS waiting,
      SUM(state IN ('failed', 'dead')) AS failed,
      DATE_FORMAT(CONVERT_TZ(MAX(sent_at), 'UTC', 'America/Los_Angeles'),
        '%Y-%m-%d') AS last
     FROM op_email_queue
     GROUP BY category
     ORDER BY category`
  );
  const queue = rows.map((r) => ({
    category: String(r.category),
    failed: Number(r.failed),
    last: r.last as string | null,
    recent: Number(r.recent),
    sent: Number(r.sent),
    waiting: Number(r.waiting),
  }));

  const kinds: IResEmailCatalog["kinds"] = [];
  for (const kind of EMAIL_CATALOG) {
    const text = [];
    for (const { slug, variant } of kind.text) {
      // fill each {{field}} with itself, so the reader sees what gets filled in
      const { fields } = EMAIL_TEMPLATES.find((t) => t.slug === slug)!;
      const { bodyText, subject } = await emailText(
        pool,
        slug,
        Object.fromEntries(fields.map((f) => [f, `{{${f}}}`]))
      );
      text.push({ body: bodyText, subject, variant });
    }
    const due = DUE[kind.category];
    kinds.push({
      ...kind,
      due: due ? { n: await due.count(), unit: due.unit } : null,
      stats: queue
        .filter((q) => matchesCategory(kind, q.category))
        .reduce(add, NONE),
      text,
    });
  }

  return res.status(200).json({
    kinds,
    unlisted: {
      categories: queue.filter(
        (q) => !EMAIL_CATALOG.some((k) => matchesCategory(k, q.category))
      ),
      templates: unlistedTemplates().map((t) => t.label),
    },
  } satisfies IResEmailCatalog);
};

export default withSuperAdmin(catalog);
