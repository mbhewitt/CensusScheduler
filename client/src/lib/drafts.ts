import dayjs from "dayjs";

// #907: setup edits save as drafts (op_drafts) and a FormEditor publishes
// them. These are the API paths that only take writes from a publish; the
// editors send everything else to /api/drafts.
export const DRAFT_PATHS = [
  /^\/api\/shifts\/types(\/\d+)?$/,
  /^\/api\/shifts\/types\/\d+\/times(\/-?\d+)?$/,
  /^\/api\/shifts\/positions(\/\d+)?$/,
  /^\/api\/shifts\/categories(\/\d+)?$/,
  /^\/api\/roles(\/\d+(\/(discord|display))?)?$/,
  /^\/api\/shift-release(\?[\w=&%.-]*)?$/,
  /^\/api\/forms\/\d+$/,
];

export const isDraftPath = (path: string) =>
  DRAFT_PATHS.some((re) => re.test(path));

// sent on the replay of a draft; without it these routes refuse writes
export const PUBLISH_HEADER = "x-census-publish";

export type DiffRow = {
  after: string | null;
  before: string | null;
  key: string;
};

// one row per leaf that differs, keyed by its path ("timeList.2.slots")
export const jsonDiff = (
  before: unknown,
  after: unknown,
  sep = "."
): DiffRow[] => {
  const flat = (v: unknown, at: string, out: Map<string, string>) => {
    if (v !== null && typeof v === "object") {
      for (const [k, x] of Object.entries(v)) {
        flat(x, at ? `${at}${sep}${k}` : k, out);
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

// #1057 (11): the Drafts card speaks the screens' language: their labels, and
// the names behind the ids, never field names or database ids.
export interface IDraftNames {
  category: Record<number, string>;
  role: Record<number, string>;
  type: Record<number, string>;
}

const LABELS: Record<string, string> = {
  alias: "Alias",
  canceled: "Canceled",
  category: "Category",
  checked: "On",
  closeAt: "Closes",
  closesAt: "Closes",
  critical: "Critical",
  date: "Day",
  decisions: "Decisions",
  department: "Department",
  details: "Details",
  embargoFrom: "Dated from",
  endTime: "End time",
  endTimeOffset: "End time offset (min)",
  help: "Help text",
  hiddenRole: "Hidden from role",
  hiddenRoleIds: "Hidden from roles",
  information: "Information",
  instance: "Instance",
  intro: "Introduction",
  inviteRoleIds: "Only for roles",
  isCheckInDefault: "Check in by default",
  isCore: "Core",
  isOffPlaya: "Off playa",
  label: "Text",
  lead: "Lead",
  meal: "Meal",
  name: "Name",
  notes: "Notes",
  opensAt: "Opens",
  options: "Choices",
  other: 'Offer "Other"',
  positionList: "Positions",
  prerequisite: "Prerequisite",
  questions: "Questions",
  releaseAt: "Opens",
  required: "Required",
  resultsRoleIds: "Who sees results",
  role: "Role",
  roleId: "Role",
  sapPoints: "CSP",
  shiftNameId: "Shifts",
  showIf: "Only show if",
  slots: "Slots",
  startTime: "Start time",
  startTimeOffset: "Start time offset (min)",
  status: "Status",
  timeList: "Times",
  title: "Title",
  type: "Type",
};
// database ids: they identify a row, and mean nothing to a reader
const HIDDEN = new Set([
  "id",
  "key",
  "positionId",
  "timeId",
  "timePositionId",
]);

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj =>
  v !== null && typeof v === "object" && !Array.isArray(v);

// lists whose entries are matched by id, so that removing one time doesn't
// show every later one as changed
const ITEMS: Record<
  string,
  { heading: (x: Obj, i: number) => string; ids: string[] }
> = {
  decisions: { heading: (x) => String(x.label ?? "Decision"), ids: ["key"] },
  positionList: {
    heading: (x, i) => String(x.name ?? `Position ${i + 1}`),
    ids: ["positionId", "timePositionId"],
  },
  questions: { heading: (x) => `"${x.label ?? ""}"`, ids: ["id"] },
  timeList: {
    heading: (x) =>
      `${dayjs(String(x.startTime)).format("MMM D, HH:mm")}${x.instance ? ` (${x.instance})` : ""}`,
    ids: ["timeId"],
  },
};

export const draftRows = (
  before: unknown,
  after: unknown,
  names: IDraftNames
): DiffRow[] => {
  // one heading per list entry, from "before" where it has one
  const headings = new Map<string, string>();
  const idOf = (field: string, x: Obj, i: number) =>
    `${field}:${ITEMS[field].ids.map((k) => x[k]).find((v) => v) ?? `#${i}`}`;
  const collect = (v: unknown, field: string) => {
    if (Array.isArray(v)) {
      v.forEach((x, i) => {
        if (ITEMS[field] && isObj(x)) {
          const id = idOf(field, x, i);
          if (!headings.has(id)) headings.set(id, ITEMS[field].heading(x, i));
        }
        collect(x, "");
      });
    } else if (isObj(v)) {
      for (const [k, x] of Object.entries(v)) collect(x, k);
    }
  };
  collect(before, "");
  collect(after, "");

  const nameIn = (list: Record<number, string>, v: unknown) =>
    v === null || v === undefined || v === 0 || v === ""
      ? ""
      : (list[Number(v)] ?? "(removed)");
  const screen = (v: unknown, field: string): unknown => {
    if (field.endsWith("RoleIds") && Array.isArray(v)) {
      return v.map((id) => nameIn(names.role, id)).join(", ");
    }
    if (field === "roleId") return nameIn(names.role, v);
    if (field === "shiftNameId") {
      return nameIn(names.type, v) || "All on-playa shifts";
    }
    if (isObj(v)) {
      // the forms send these as { id } or { name }
      if (field === "category" || field === "prerequisite") {
        return v.name ?? nameIn(names.category, v.id);
      }
      if (field === "role" || field === "hiddenRole") {
        return v.name ?? nameIn(names.role, v.id);
      }
      if (field === "department") return v.name;
      if (field === "showIf") {
        const question = headings.get(`questions:${v.id}`) ?? "(removed)";
        return `${question} is ${v.equals}`;
      }
      return Object.fromEntries(
        Object.entries(v)
          .filter(([k, x]) => !HIDDEN.has(k) && x !== undefined)
          .map(([k, x]) => [LABELS[k] ?? k, screen(x, k)])
      );
    }
    if (Array.isArray(v)) {
      const out: Obj = {};
      v.forEach((x, i) => {
        let key = String(i + 1);
        let value = x;
        if (ITEMS[field] && isObj(x)) {
          key = headings.get(idOf(field, x, i))!;
          if (key in out) key = `${key} (${i + 1})`;
          // a position's name is its heading
          if (field === "positionList") value = { ...x, name: undefined };
        }
        out[key] = screen(value, "");
      });
      return out;
    }
    return typeof v === "boolean" ? (v ? "Yes" : "No") : v;
  };
  return jsonDiff(screen(before, ""), screen(after, ""), " › ");
};
