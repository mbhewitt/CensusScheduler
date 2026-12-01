// #850 pure helpers (unit-tested); contentCalendar.ts has the db parts

export const CALENDAR_STATUSES = [
  "todo",
  "draft",
  "review",
  "published",
] as const;
export type CalendarStatus = (typeof CALENDAR_STATUSES)[number];
export interface ICalendarEntry {
  checklistItem: null | string;
  entryId: number;
  link: null | string;
  notes: null | string;
  ownerId: null | number;
  ownerName: null | string;
  releaseAt: null | string; // "YYYY-MM-DD HH:mm", Pacific
  status: CalendarStatus;
  title: string;
  updateBy: null | string; // "YYYY-MM-DD"
  year: number;
}

// Copy to next year: same weekday a year on (52 weeks). ponytail: event dates
// drift a week every few years; owners adjust the copies.
export const nextYearDate = (d: null | string): null | string => {
  if (!d) return null;
  const t = new Date(`${d.slice(0, 10)}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 364);
  return t.toISOString().slice(0, 10) + d.slice(10);
};

// remind 7 days before "update by" and on the day, until it's published
export const REMIND_DAYS = [7, 0];
