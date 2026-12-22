import dayjs, { Dayjs } from "dayjs";

// format for start date time, date name, and time display
export const formatDateDB = (date: string) => {
  return dayjs(date).format("YYYY-MM-DD");
};
export const formatDate = (date: string) => {
  return dayjs(date).format("MMM DD");
};
export const formatDateYear = (date: string) => {
  return dayjs(date).format("YYYY, MMM DD");
};
export const formatDateDay = (date: string) => {
  return dayjs(date).format("dddd");
};
// op_dates.datename is an internal short code (PreFri, BurnSat); people get it
// spelled out (#615). A name that is not a code (Training) is shown as it is.
const WEEKDAYS: Record<string, string> = {
  Sun: "Sunday",
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thur: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
};
const SPECIAL_DAYS: Record<string, string> = {
  EarlyMan: "Pre-event Saturday",
  OpenSun: "Opening Sunday",
  BurnSat: "Man Burn Saturday",
  TempleSun: "Temple Burn Sunday",
};
export const spellDateName = (dateName: string) => {
  if (SPECIAL_DAYS[dateName]) return SPECIAL_DAYS[dateName];
  const [, phase, day] =
    dateName.match(/^(Early|Pre|Post)?(Sun|Mon|Tue|Wed|Thur|Fri|Sat)$/) ?? [];
  if (!day) return dateName;
  if (!phase) return WEEKDAYS[day];
  return `${phase === "Post" ? "Post" : "Pre"}-event ${WEEKDAYS[day]}`;
};
export const formatDateName = (date: string, dateName?: string) => {
  return dateName
    ? `${formatDate(date)} - ${spellDateName(dateName)}`
    : formatDate(date);
};
export const formatTime = (startTime: string, endTime: string) => {
  // Accepts either "HH:mm" or "YYYY-MM-DD HH:mm" -- if a date is present, strip it.
  const toTime = (t: string) => {
    if (!t) return t;
    const parsed = dayjs(t);
    return parsed.isValid() ? parsed.format("HH:mm") : t;
  };
  return `${toTime(startTime)} - ${toTime(endTime)}`;
};
export const formatDateTime = (dateTime?: Dayjs | null | string) => {
  return dateTime
    ? dayjs(dateTime).format("YYYY-MM-DD HH:mm")
    : dayjs().format("YYYY-MM-DD HH:mm");
};
// A Pacific wall-clock time as the app stores it ("2026-01-08 17:00"), for
// people who have never seen a timestamp.
export const formatLongDateTime = (dateTime: string) =>
  `${dayjs(dateTime).format("dddd, MMMM D [at] h:mm A")} Pacific time`;
