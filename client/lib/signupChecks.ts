// #439 / #616: sign-up rules that somebody has tripped, read from what is
// already there. Front-end warnings, admin overrides and later changes all let
// these through; this lists them so a person can reach out. Nothing blocks.
import dayjs from "dayjs";

export const CHECK_LABELS = {
  "arrival-after-shift": "Arrives after their first shift",
  "arrival-same-day": "First shift is the day they arrive",
  "arrival-before-sap": "Arrives before their SAP admits them",
  "sap-after-shift": "SAP is not before their first shift",
  overlap: "Two shifts at once",
  "max-per-volunteer": "More of a position than allowed",
  "min-csp": "Too few CSP for what they asked for",
  "role-required": "Position needs a role they do not have",
  "duplicate-account": "Email is on more than one account",
} as const;
export type CheckRule = keyof typeof CHECK_LABELS;

export interface CheckShift {
  date: string; // YYYY-MM-DD
  end: string; // "YYYY-MM-DD HH:mm"
  max: number | null;
  minCsp: number | null;
  missingRole: string | null;
  onPlaya: boolean; // not an off-playa or Training shift
  points: number;
  position: string;
  positionTypeId: number;
  start: string;
}

export const shortDay = (date: string) => dayjs(date).format("ddd M/D");

// the arrival date against a shift date: null when the shift is later
export const arrivalClash = (
  arrivalDate: string | null,
  shiftDate: string | null
): "arrival-after-shift" | "arrival-same-day" | null => {
  if (!arrivalDate || !shiftDate || shiftDate > arrivalDate) return null;
  return shiftDate < arrivalDate ? "arrival-after-shift" : "arrival-same-day";
};

export function signupProblems({
  arrivalDate,
  sapDate,
  shifts,
}: {
  arrivalDate: string | null;
  sapDate: string | null;
  shifts: CheckShift[];
}): { detail: string; rule: CheckRule }[] {
  const found: { detail: string; rule: CheckRule }[] = [];
  const add = (rule: CheckRule, details: string[]) => {
    if (details.length)
      found.push({ detail: [...new Set(details)].join("; "), rule });
  };
  const earliest = (list: CheckShift[]) =>
    list.map((s) => s.date).sort()[0] ?? null;

  const first = earliest(shifts.filter((s) => s.onPlaya));
  const clash = arrivalClash(arrivalDate, first);
  if (clash)
    add(clash, [
      `Arrives ${shortDay(arrivalDate!)}, first shift ${shortDay(first!)}`,
    ]);
  if (arrivalDate && sapDate && arrivalDate < sapDate)
    add("arrival-before-sap", [
      `Arrives ${shortDay(arrivalDate)}, SAP is for ${shortDay(sapDate)}`,
    ]);
  const firstCsp = earliest(shifts.filter((s) => s.onPlaya && s.points > 0));
  if (sapDate && firstCsp && sapDate >= firstCsp)
    add("sap-after-shift", [
      `SAP is for ${shortDay(sapDate)}, first shift ${shortDay(firstCsp)}`,
    ]);

  // strict overlap: shifts that only touch are fine (#424)
  const byStart = [...shifts].sort((a, b) => a.start.localeCompare(b.start));
  add(
    "overlap",
    byStart.flatMap((a, i) =>
      byStart
        .slice(i + 1)
        .filter((b) => b.start < a.end && a.start < b.end)
        .map((b) => `${a.position} and ${b.position} on ${shortDay(a.date)}`)
    )
  );

  const held = (s: CheckShift) =>
    shifts.filter((o) => o.positionTypeId === s.positionTypeId).length;
  add(
    "max-per-volunteer",
    shifts
      .filter((s) => s.max !== null && held(s) > s.max)
      .map((s) => `${held(s)} ${s.position}, at most ${s.max}`)
  );
  // the points from their other sign-ups (#436)
  const total = shifts.reduce((sum, s) => sum + s.points, 0);
  add(
    "min-csp",
    shifts
      .filter((s) => s.minCsp !== null && total - s.points < s.minCsp)
      .map((s) => `${s.position} asks for ${s.minCsp} CSP first`)
  );
  add(
    "role-required",
    shifts
      .filter((s) => s.missingRole)
      .map((s) => `${s.position} needs ${s.missingRole}`)
  );
  return found;
}
