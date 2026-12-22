import dayjs, { Dayjs } from "dayjs";

// #983: a missing or unreadable date prints nothing, never "Invalid Date"
const format = (date: string, template: string) =>
  date && dayjs(date).isValid() ? dayjs(date).format(template) : "";

// format for start date time, date name, and time display
export const formatDateDB = (date: string) => format(date, "YYYY-MM-DD");
export const formatDate = (date: string) => format(date, "MMM DD");
export const formatDateYear = (date: string) => format(date, "YYYY, MMM DD");
export const formatDateDay = (date: string) => format(date, "dddd");
export const formatDateName = (date: string, dateName?: string) =>
  [formatDate(date), dateName].filter(Boolean).join(" - ");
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
