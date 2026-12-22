import type { NextApiRequest, NextApiResponse } from "next";
import QRCode from "qrcode";

import { getFact } from "@/lib/facts";
import {
  qrReminder,
  reminderIcs,
  upcomingReminders,
} from "@/lib/surveyReminders";
import { pool } from "lib/database";

// GET /api/census-reminders: the reminders still ahead for the next event and
// the offline QR code for one of them. Public, like the page.
const censusReminders = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") return res.status(404).end();
  const { reminders, year } = await upcomingReminders(pool);
  if (!year || !reminders.length) {
    return res.status(200).json({ qr: null, reminders: [], year });
  }
  const link = await getFact(pool, "fact.survey.link.calendar");
  // the QR holds the event itself, so scanning it works with no connection
  const ics = reminderIcs([qrReminder(reminders)], year, link);
  const svg = await QRCode.toString(ics, { type: "svg" });
  return res.status(200).json({
    qr: {
      png: await QRCode.toDataURL(ics, { width: 660 }),
      svg: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    },
    reminders: reminders.map(({ key, label, local, recommended }) => ({
      key,
      label,
      local,
      recommended,
    })),
    year,
  });
};

export default censusReminders;
