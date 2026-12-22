// #852: the setup forms' required fields, checked by their API routes too
// (shift types, positions, categories, roles, dates). Pure, unit-tested.

export const isName = (v: unknown, max = 255): v is string =>
  typeof v === "string" && v.trim() !== "" && v.length <= max;

// #852: a request body is whatever was sent; these say what a field is before
// it reaches a query. A whole number, or its digits as text (form fields and
// ids from a URL arrive that way):
export const isInt = (v: unknown) =>
  (typeof v === "number" || (typeof v === "string" && /^-?\d+$/.test(v))) &&
  Number.isSafeInteger(Number(v));
export const isOptionalInt = (v: unknown) => v == null || isInt(v);
export const isOptionalText = (v: unknown) =>
  v == null || typeof v === "string";
const isOptionalFlag = (v: unknown) => v == null || typeof v === "boolean";

// The shift type form: a name, a category, and per time: end after start,
// 1–1000 slots and 0–100 CSP per position. null = fine.
export const shiftTypeProblem = (body: {
  information?: {
    category?: { id?: unknown };
    details?: unknown;
    hiddenRole?: { id?: unknown };
    isCheckInDefault?: unknown;
    isCore?: unknown;
    isOffPlaya?: unknown;
    name?: unknown;
  };
  timeList?: {
    canceled?: unknown;
    endTime?: unknown;
    instance?: unknown;
    meal?: unknown;
    notes?: unknown;
    positionList?: {
      alias?: unknown;
      positionId?: unknown;
      sapPoints?: unknown;
      slots?: unknown;
      timePositionId?: unknown;
    }[];
    startTime?: unknown;
    timeId?: unknown;
  }[];
}): null | string => {
  const { information, timeList = [] } = body;
  if (!isName(information?.name)) return "A name is required.";
  const categoryId = information?.category?.id;
  if (!isInt(categoryId) || !Number(categoryId))
    return "A category is required.";
  if (
    !isOptionalText(information?.details) ||
    !isOptionalInt(information?.hiddenRole?.id) ||
    ![
      information?.isCheckInDefault,
      information?.isCore,
      information?.isOffPlaya,
    ].every(isOptionalFlag)
  )
    return "Bad shift type field.";
  if (!Array.isArray(timeList)) return "Bad time list.";
  for (const t of timeList) {
    if (
      !isOptionalInt(t.timeId) ||
      !isOptionalFlag(t.canceled) ||
      ![t.instance, t.meal, t.notes, t.startTime, t.endTime].every(
        isOptionalText
      )
    )
      return "Bad time field.";
    const start = Date.parse(String(t.startTime));
    const end = Date.parse(String(t.endTime));
    if (!(start < end)) return "Each time must end after it starts.";
    for (const p of t.positionList ?? []) {
      if (
        !isOptionalInt(p.positionId) ||
        !isOptionalInt(p.timePositionId) ||
        !isOptionalText(p.alias) ||
        // their values are checked below; a list or object is not a value
        [p.slots, p.sapPoints].some((v) => typeof v === "object" && v !== null)
      )
        return "Bad position field.";
      const slots = Number(p.slots);
      const csp = Number(p.sapPoints);
      if (!Number.isInteger(slots) || slots < 1 || slots > 1000)
        return "Slots must be 1–1000.";
      if (!Number.isInteger(csp) || csp < 0 || csp > 100)
        return "CSP must be 0–100.";
    }
  }
  return null;
};
