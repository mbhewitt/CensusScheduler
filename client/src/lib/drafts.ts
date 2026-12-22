// #907: setup edits save as drafts (op_drafts) and a FormEditor publishes
// them. These are the API paths that only take writes from a publish; the
// editors send everything else to /api/drafts.
export const DRAFT_PATHS = [
  /^\/api\/shifts\/types(\/\d+)?$/,
  /^\/api\/shifts\/types\/\d+\/times(\/-?\d+)?$/,
  /^\/api\/shifts\/positions(\/\d+)?$/,
  /^\/api\/shifts\/categories(\/\d+)?$/,
  /^\/api\/roles(\/\d+(\/display)?)?$/,
  /^\/api\/shift-release(\?[\w=&%.-]*)?$/,
  /^\/api\/forms\/\d+$/,
];

export const isDraftPath = (path: string) =>
  DRAFT_PATHS.some((re) => re.test(path));

// sent on the replay of a draft; without it these routes refuse writes
export const PUBLISH_HEADER = "x-census-publish";
// #421: the publisher chose not to email signed-up volunteers about this change
export const NO_NOTIFY_HEADER = "x-census-no-notify";

export type DiffRow = {
  after: string | null;
  before: string | null;
  key: string;
};

// one row per leaf that differs, keyed by its path ("timeList.2.slots")
export const jsonDiff = (before: unknown, after: unknown): DiffRow[] => {
  const flat = (v: unknown, at: string, out: Map<string, string>) => {
    if (v !== null && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        flat(x, at ? `${at}.${k}` : k, out);
      }
    } else if (v !== undefined && !(v === null && !at)) {
      // (a null body — a create's "before", a delete's "after" — is empty)
      out.set(at || "(value)", v === null ? "" : String(v));
    }
    return out;
  };
  const b = flat(before, "", new Map());
  const a = flat(after, "", new Map());
  return [...new Set([...b.keys(), ...a.keys()])]
    .filter((key) => b.get(key) !== a.get(key))
    .map((key) => ({
      after: a.get(key) ?? null,
      before: b.get(key) ?? null,
      key,
    }));
};
