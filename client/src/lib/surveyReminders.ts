import { createEvents, type EventAttributes } from "ics";
import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";

// #855: the survey reminders are days counted from the Man burn (op_dates
// BurnSat), so they follow the event calendar. Times are Pacific.
// ponytail: all of them fall in September or October, always daylight time.
const PT_OFFSET_HOURS = 7;

export const REMINDERS = [
  {
    days: 0,
    key: "saturday-after-man-burn",
    label: "Saturday night after the Man burns",
    time: [22, 0],
  },
  { days: 2, key: "labor-day", label: "Labor Day afternoon", time: [14, 0] },
  {
    days: 3,
    key: "tuesday-noon",
    label: "Tuesday post-event",
    recommended: true,
    time: [12, 0],
  },
  {
    days: 6,
    key: "friday-afternoon",
    label: "Friday afternoon",
    time: [16, 0],
  },
  {
    days: 8,
    key: "sunday-decompression",
    label: "Sunday after decompression",
    recommended: true,
    time: [15, 0],
  },
  {
    days: 31,
    final: true,
    key: "final-nudge",
    label: "Final October reminder",
    recommended: true,
    time: [12, 0],
  },
] as const;

// the reminder the offline QR code adds, while it is still ahead
const QR_KEY = "sunday-decompression";

export interface IReminder {
  key: string;
  label: string;
  // Pacific wall clock, "YYYY-MM-DD HH:mm"
  local: string;
  recommended: boolean;
  utc: Date;
}

export const remindersFor = (burnSat: string, now = new Date()) => {
  const [y, m, d] = burnSat.split("-").map(Number);
  return REMINDERS.map((r): IReminder => {
    const local = new Date(Date.UTC(y, m - 1, d + r.days, ...r.time));
    return {
      key: r.key,
      label: r.label,
      local: local.toISOString().slice(0, 16).replace("T", " "),
      recommended: "recommended" in r,
      utc: new Date(local.getTime() + PT_OFFSET_HOURS * 3600_000),
    };
  }).filter((r) => r.utc > now);
};

// The reminders still ahead for the event in op_dates; none once they have all
// passed or before the dates are entered.
export const upcomingReminders = async (pool: Pool) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT `date` FROM op_dates WHERE datename = 'BurnSat' AND NOT delete_date"
  );
  if (!rows.length) return { reminders: [] as IReminder[], year: null };
  const burnSat = String(rows[0].date);
  return { reminders: remindersFor(burnSat), year: burnSat.slice(0, 4) };
};

export const qrReminder = (reminders: IReminder[]) =>
  reminders.find((r) => r.key === QR_KEY) ?? reminders[reminders.length - 1];

// "recommended", "all" or one reminder's key
export const pickReminders = (reminders: IReminder[], name: string) =>
  name === "all"
    ? reminders
    : reminders.filter((r) =>
        name === "recommended" ? r.recommended : r.key === name
      );

const utcParts = (at: Date): [number, number, number, number, number] => [
  at.getUTCFullYear(),
  at.getUTCMonth() + 1,
  at.getUTCDate(),
  at.getUTCHours(),
  at.getUTCMinutes(),
];

export const reminderIcs = (
  reminders: IReminder[],
  year: string,
  link: string
) => {
  const events = reminders.map((r): EventAttributes => {
    const final = r.key === "final-nudge";
    return {
      alarms: [
        {
          action: "display",
          description: final
            ? "The Census survey is still open. Do it now!"
            : `Fill out your ${year} Black Rock City Census survey!`,
          trigger: { before: true, minutes: 0 },
        },
      ],
      description: `${
        final
          ? "Did you fill out your Census survey yet? It can't stay open forever. Practice some immediacy and click the link now!"
          : `Click below to fill out the ${year} Black Rock City (BRC) Census online survey.`
      }\n${link}`,
      duration: { minutes: 30 },
      location: "Online",
      productId: `-//Black Rock City Census//${year} Survey Reminders//EN`,
      start: utcParts(r.utc),
      startInputType: "utc",
      startOutputType: "utc",
      status: "CONFIRMED",
      title: final
        ? "Census survey is still open. Done? Do it now!"
        : "Fill out your Census survey!",
      transp: "TRANSPARENT",
      uid: `${year}-census-survey-${r.key}@blackrockcitycensus.org`,
      url: link,
    };
  });
  const { error, value } = createEvents(events);
  if (error || !value) throw new Error(`Could not build reminders: ${error}`);
  return value;
};
