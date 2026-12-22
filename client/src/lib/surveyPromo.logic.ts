// #855 / #548: what the "promote the survey" checklist item offers. Until the
// Man burns it asks for a calendar reminder; from that day the survey itself,
// until the last reminder (31 days on) is well past. Dates are "YYYY-MM-DD".
export const SURVEY_OPEN_DAYS = 42;

export const surveyPhase = (
  burnSat: string | undefined,
  today: string
): "before" | "open" | null => {
  if (!burnSat) return null;
  if (today < burnSat.slice(0, 10)) return "before";
  const end = new Date(`${burnSat.slice(0, 10)}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + SURVEY_OPEN_DAYS);
  return today <= end.toISOString().slice(0, 10) ? "open" : null;
};

export const todayPacific = (now = new Date()) =>
  now.toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });
