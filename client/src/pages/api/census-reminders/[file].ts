import { promises as fs } from "node:fs";
import path from "node:path";
import type { NextApiRequest, NextApiResponse } from "next";

import { FACTS, getFact } from "@/lib/facts";
import {
  pickReminders,
  reminderIcs,
  upcomingReminders,
} from "@/lib/surveyReminders";
import { pool } from "lib/database";

const FILE_RE = /^[\w-]+\.ics$/;
const BUILT_IN = FACTS.find(
  (f) => f.slug === "fact.survey.link.calendar"
)!.value;

// iCalendar lines are folded at 75 octets (RFC 5545 3.1); unfold, swap the
// link, fold again.
// ponytail: folds by UTF-16 units, so a line with non-ASCII text can run a
// few octets over; calendar apps accept that.
const relink = (ics: string, link: string) =>
  ics
    .replace(/\r\n[ \t]/g, "")
    .split("\r\n")
    .map((line) => {
      const out = [];
      let rest = line.split(BUILT_IN).join(link);
      while (rest.length > 75) {
        out.push(rest.slice(0, 75));
        rest = ` ${rest.slice(75)}`;
      }
      out.push(rest);
      return out.join("\r\n");
    })
    .join("\r\n");

// GET /census-reminders/<file>.ics (rewritten here, #795 4c), with the
// published calendar survey link. Public. survey-<name>.ics is built from the
// event dates (#855); other names are the hosted files (#589), kept because
// their links are already out.
const censusReminder = async (req: NextApiRequest, res: NextApiResponse) => {
  const file = String(req.query.file ?? "");
  if (req.method !== "GET" || !FILE_RE.test(file)) {
    return res.status(404).end();
  }
  const link = await getFact(pool, "fact.survey.link.calendar");
  const send = (body: string) => {
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment");
    return res.status(200).send(body);
  };

  const [, name] = file.match(/^survey-([\w-]+)\.ics$/) ?? [];
  if (name) {
    const { reminders, year } = await upcomingReminders(pool);
    const picked = pickReminders(reminders, name);
    if (!year || !picked.length) return res.status(404).end();
    return send(reminderIcs(picked, year, link));
  }

  let ics: string;
  try {
    ics = await fs.readFile(
      path.join(process.cwd(), "public", "census-reminders", file),
      "utf8"
    );
  } catch {
    return res.status(404).end();
  }
  return send(link === BUILT_IN ? ics : relink(ics, link));
};

export default censusReminder;
