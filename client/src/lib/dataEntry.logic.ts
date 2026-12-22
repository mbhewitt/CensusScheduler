// #734 lab data entry: the paper form's fields, the keying rules, and the
// exports. Pure (no db), unit-tested in tests/unit/dataEntry.test.ts.
//
// Answer conventions (one string per field id):
//   "."      left blank on the paper
//   num      the digits as written ("34")
//   choice   the option number, 1-based ("3")
//   multi    option numbers, ascending, comma-joined ("1,5")
//   text     the words as written
// An option whose label ends in "*" has a write-in line; its words go in
// `${id}_text`.

export interface EntryField {
  digits?: number; // num: how many digits fit on the paper
  id: string;
  label: string;
  max?: number; // num: above this asks "are you sure?" (never blocks)
  min?: number;
  options?: string[]; // choice / multi
  type: "choice" | "multi" | "num" | "text";
}
export type EntryAnswers = Record<string, string>;
export interface EntryEnvelope {
  lane: string;
  shiftDate: string;
  shiftLabel: string;
  site: string;
}

export const ENTRY_SITES = ["BxB", "Airport", "Gate"] as const;
// "YYYY-MM-DD HH:MM:SS" in Black Rock City (Pacific) time, whatever zone the
// laptop or server is in; a UTC date is already tomorrow by 5 pm there.
export const pacificNow = (d = new Date()) =>
  d.toLocaleString("sv-SE", { timeZone: "America/Los_Angeles" });
export const BLANK = ".";
const MAX_TEXT = 200;

// Option n (0-based) is keyed 1–9, then a, b, c… (the E001 spec: a–d = 10–13)
export const optionKey = (i: number) =>
  i < 9 ? String(i + 1) : String.fromCharCode(97 + i - 9);
export const optionFromKey = (key: string, count: number) => {
  const i = /^[1-9]$/.test(key)
    ? Number(key) - 1
    : /^[a-z]$/.test(key)
      ? key.charCodeAt(0) - 97 + 9
      : -1;
  return i >= 0 && i < count ? i : -1;
};
export const isWriteIn = (label = "") => label.endsWith("*");

// One keystroke on the current field. The keying screen calls this; anything
// it rejects buzzes and doesn't advance.
export type KeyResult =
  | { kind: "back" }
  | { kind: "buffer"; buf: string }
  | { kind: "commit"; value: string }
  | { kind: "reject" };
export const keyStep = (
  field: EntryField,
  buf: string,
  key: string
): KeyResult => {
  if (key === "Backspace")
    return buf ? { kind: "buffer", buf: buf.slice(0, -1) } : { kind: "back" };
  if (key === BLANK && !buf) return { kind: "commit", value: BLANK };
  const n = field.options?.length ?? 0;
  switch (field.type) {
    case "num": {
      if (key === "Enter")
        return buf ? { kind: "commit", value: buf } : { kind: "reject" };
      if (!/^\d$/.test(key)) return { kind: "reject" };
      const next = buf + key;
      if (next.length > (field.digits ?? 3)) return { kind: "reject" };
      return next.length === (field.digits ?? 3)
        ? { kind: "commit", value: next }
        : { kind: "buffer", buf: next };
    }
    case "choice": {
      const i = optionFromKey(key, n);
      return i < 0
        ? { kind: "reject" }
        : { kind: "commit", value: String(i + 1) };
    }
    case "multi": {
      if (key === "Enter")
        return buf ? { kind: "commit", value: buf } : { kind: "reject" };
      const i = optionFromKey(key, n);
      if (i < 0) return { kind: "reject" };
      const set = new Set(buf ? buf.split(",").map(Number) : []);
      if (set.has(i + 1)) set.delete(i + 1);
      else set.add(i + 1);
      return { kind: "buffer", buf: [...set].sort((a, b) => a - b).join(",") };
    }
    default:
      return { kind: "reject" }; // text fields are typed in their own box
  }
};

// Outliers ask, they don't block (E001 I4): a legitimately odd answer stays.
export const outlier = (field: EntryField, value: string) =>
  field.type === "num" &&
  value !== BLANK &&
  ((field.min != null && Number(value) < field.min) ||
    (field.max != null && Number(value) > field.max));

// Server-side check of a whole form against the layout. null = fine.
export const answersProblem = (
  fields: EntryField[],
  answers: unknown
): null | string => {
  if (!answers || typeof answers !== "object" || Array.isArray(answers))
    return "Answers missing.";
  const a = answers as Record<string, unknown>;
  const known = new Set<string>();
  for (const f of fields) {
    known.add(f.id);
    const v = a[f.id];
    if (typeof v !== "string") return `${f.label}: missing.`;
    if (v === BLANK) continue;
    const n = f.options?.length ?? 0;
    let writeIn = false;
    if (f.type === "num") {
      if (!/^\d+$/.test(v) || v.length > (f.digits ?? 3))
        return `${f.label}: not a number that fits.`;
    } else if (f.type === "choice") {
      const i = Number(v);
      if (!Number.isInteger(i) || i < 1 || i > n || String(i) !== v)
        return `${f.label}: not an option.`;
      writeIn = isWriteIn(f.options?.[i - 1]);
    } else if (f.type === "multi") {
      const list = v.split(",").map(Number);
      const sorted = [...new Set(list)].sort((x, y) => x - y);
      if (
        sorted.join(",") !== v ||
        list.some((i) => !Number.isInteger(i) || i < 1 || i > n)
      )
        return `${f.label}: not a list of options.`;
      writeIn = list.some((i) => isWriteIn(f.options?.[i - 1]));
    } else if (v.length > MAX_TEXT) return `${f.label}: too long.`;
    const text = a[`${f.id}_text`];
    if (text !== undefined) {
      if (!writeIn || typeof text !== "string" || text.length > MAX_TEXT)
        return `${f.label}: unexpected write-in.`;
      known.add(`${f.id}_text`);
    }
  }
  const extra = Object.keys(a).find((k) => !known.has(k));
  return extra ? `Unknown field ${extra}.` : null;
};

export interface EntryFormRow {
  answers: EntryAnswers;
  envelope: EntryEnvelope & { envelopeId: number; rekeyOf: null | number };
  formId: number;
  keyedAt: string;
  keyedBy: number;
  seq: number;
}

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const line = (vals: unknown[]) => vals.map(cell).join(",");
const fieldColumns = (fields: EntryField[]) =>
  fields.flatMap((f) =>
    f.options?.some(isWriteIn) || f.type === "text"
      ? [f.id, `${f.id}_text`]
      : [f.id]
  );

// The spreadsheet shape analysts use today: one column per form, one row per
// field (E001: keeps the downstream pipeline untouched in year 1).
export const wideCsv = (fields: EntryField[], forms: EntryFormRow[]) => {
  const head = (label: string, get: (f: EntryFormRow) => unknown) =>
    line([label, ...forms.map(get)]);
  return [
    head("form", (f) => f.formId),
    head("site", (f) => f.envelope.site),
    head("shift_date", (f) => f.envelope.shiftDate),
    head("shift", (f) => f.envelope.shiftLabel),
    head("lane", (f) => f.envelope.lane),
    head("envelope", (f) => f.envelope.envelopeId),
    head("seq", (f) => f.seq),
    ...fieldColumns(fields).map((id) => head(id, (f) => f.answers[id] ?? "")),
  ].join("\n");
};

// Tidy: one row per form × field, with who keyed it and when.
export const longCsv = (fields: EntryField[], forms: EntryFormRow[]) =>
  [
    line([
      "form",
      "envelope",
      "rekey_of",
      "site",
      "shift_date",
      "shift",
      "lane",
      "seq",
      "keyed_by",
      "keyed_at",
      "field",
      "value",
    ]),
    ...forms.flatMap((f) =>
      fieldColumns(fields)
        .filter((id) => f.answers[id] !== undefined)
        .map((id) =>
          line([
            f.formId,
            f.envelope.envelopeId,
            f.envelope.rekeyOf ?? "",
            f.envelope.site,
            f.envelope.shiftDate,
            f.envelope.shiftLabel,
            f.envelope.lane,
            f.seq,
            f.keyedBy,
            f.keyedAt,
            id,
            f.answers[id],
          ])
        )
    ),
  ].join("\n");

// Blind re-key vs the original, form by form (same seq): the true error rate.
export const rekeyDiff = (
  fields: EntryField[],
  original: { answers: EntryAnswers; seq: number }[],
  rekey: { answers: EntryAnswers; seq: number }[]
) => {
  const bySeq = new Map(original.map((f) => [f.seq, f.answers]));
  let compared = 0;
  let differing = 0;
  for (const r of rekey) {
    const o = bySeq.get(r.seq);
    if (!o) continue;
    for (const f of fields) {
      compared++;
      if ((o[f.id] ?? "") !== (r.answers[f.id] ?? "")) differing++;
    }
  }
  return { compared, differing };
};
