// #852: the setup forms' required fields, checked by their API routes too
// (shift types, positions, categories, roles, dates). Pure, unit-tested.

export const isName = (v: unknown, max = 255): v is string =>
  typeof v === "string" && v.trim() !== "" && v.length <= max;

// The shift type form: a name, a category, and per time: end after start,
// 1–1000 slots and 0–100 CSP per position. null = fine.
export const shiftTypeProblem = (body: {
  information?: { category?: { id?: unknown }; name?: unknown };
  timeList?: {
    endTime?: unknown;
    positionList?: {
      positionId?: unknown;
      sapPoints?: unknown;
      slots?: unknown;
    }[];
    startTime?: unknown;
  }[];
}): null | string => {
  const { information, timeList = [] } = body;
  if (!isName(information?.name)) return "A name is required.";
  if (!Number(information?.category?.id)) return "A category is required.";
  for (const t of timeList) {
    const start = Date.parse(String(t.startTime));
    const end = Date.parse(String(t.endTime));
    if (!(start < end)) return "Each time must end after it starts.";
    const positions = (t.positionList ?? []).map((p) => p.positionId);
    if (
      new Set(positions.filter(Boolean)).size < positions.filter(Boolean).length
    )
      return "A time lists the same position twice.";
    for (const p of t.positionList ?? []) {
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
