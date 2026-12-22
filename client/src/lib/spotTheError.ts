// Spot the error (#967): check filled 2026 sampling forms and find what's
// wrong before your Shift Lead collects them. Pure: the page plays it, the
// API checks completion with it. Each mistake is a rule of the 2026 Random
// Sampling Guide or course (`cite`); Data Entry flags the same things.

import { type FormField, type FormFields, SHIFTS } from "./samplingGame";

export const MISTAKES = {
  port: {
    cite: "Guide: Typical Form Entries",
    name: "Port of entry",
    rule: "Circle the port of entry where the form was collected: BxB, Airport or Gate.",
  },
  shift: {
    cite: "Guide: Typical Form Entries",
    name: "Calendar",
    rule: "Circle on the calendar the shift during which the form was collected.",
  },
  ampm: {
    cite: "Course: Form Entries, Gate",
    name: "Early or late shift",
    rule: "A day with an early and a late shift is split on the calendar: circle the right half.",
  },
  lane: {
    cite: "Guide: Typical Form Entries",
    name: "Lane number",
    rule: "On Gate Road, circle the lane you are sampling in.",
  },
  "airport-lane": {
    cite: "Course: Form Entries, Airport",
    name: "A lane at the Airport",
    rule: "Airport forms have no lane: leave the lane numbers alone.",
  },
  number: {
    cite: "Guide: Typical Form Entries",
    name: "Clicker number",
    rule: "Write this vehicle's clicker number, or the interval card number at the Airport. It is a multiple of the interval.",
  },
  "number-mixed": {
    cite: "Guide: Typical Form Entries",
    name: "Odd clicker number in a stack",
    rule: "Every form from one vehicle carries that vehicle's clicker number.",
  },
  "person-dup": {
    cite: "Guide: Typical Form Entries",
    name: "Same person number twice",
    rule: "Each person gets their own number: 1 of 3, 2 of 3, 3 of 3.",
  },
  "person-total": {
    cite: "Guide: Typical Form Entries",
    name: "Wrong total",
    rule: "The second person number is the total number of people in the vehicle.",
  },
  "person-blank": {
    cite: "Guide: Typical Form Entries",
    name: "Person number missing",
    rule: "On Gate forms, fill in the person counter: which person, of how many.",
  },
  "veto-missing": {
    cite: "Guide: Partial Car Vetoes",
    name: "Veto not circled",
    rule: "When some decline, circle Adult or Child on the form of each person who declined.",
  },
  "veto-wrong": {
    cite: "Guide: Partial Car Vetoes",
    name: "Adult and Child mixed up",
    rule: "Circle Child for a decliner who is obviously a child, Adult for an adult.",
  },
  "veto-extra": {
    cite: "Course: Form Entries, Gate",
    name: "Veto circled for someone who took part",
    rule: "Adult or Child is only circled for someone who declined. For the rest, the year of birth says it.",
  },
  carveto: {
    cite: "Guide: Full Car Vetoes",
    name: "Full car veto",
    rule: "When the whole vehicle declines: one blank form with lane, shift, clicker number and Vehicle Veto circled.",
  },
  skip: {
    cite: "Guide: Skipped Vehicles on Gate",
    name: "Skipped vehicle",
    rule: "A skipped sample gets a form with Skip circled, not a veto.",
  },
  "airport-veto": {
    cite: "Guide: Airport Vetos",
    name: "Airport veto not circled",
    rule: "An Airport passenger who declines is circled Adult or Child.",
  },
  "airport-carveto": {
    cite: "Course: Form Entries, Airport",
    name: "Vehicle Veto at the Airport",
    rule: "Vehicle Veto is never used at the Airport: circle Adult or Child.",
  },
  missing: {
    cite: "Guide: Partial Car Vetoes; Data Entry Wiz Guide",
    name: "A form is missing",
    rule: "There is one form for every person in the vehicle, unless the whole vehicle declines.",
  },
  extra: {
    cite: "Guide: Full Car Vetoes",
    name: "A form too many",
    rule: "A full car veto is one single form for the whole vehicle.",
  },
} satisfies Record<string, { cite: string; name: string; rule: string }>;

export type Mistake = keyof typeof MISTAKES;
export const KINDS = Object.keys(MISTAKES) as Mistake[];

export type Where = FormField | "extra" | "missing";
export interface Planted {
  field: Where;
  forms: number[]; // tapping the field on any of these counts
  kind: Mistake;
}
type Situation =
  | "airport"
  | "airport-veto"
  | "all"
  | "carveto"
  | "partial"
  | "skip";
export interface Case {
  blank: boolean[]; // the survey questions on that form were left blank
  forms: FormFields[];
  gate: boolean;
  interval: number;
  lane: number;
  number: number; // clicker # or interval card #
  planted: Planted[];
  shift: string;
  story: string;
  want: FormFields["mark"][]; // the marks a right stack would carry
}
export type Level = "example" | "guided" | "mixed" | "solo";
export interface SpotState {
  cases: number;
  found: string[]; // mistake kinds caught
  missed: Record<string, number>;
  seed: number;
}

export const newSpot = (r: () => number = Math.random): SpotState => ({
  cases: 0,
  found: [],
  missed: {},
  seed: Math.floor(r() * 1e9),
});

export const cleanSpot = (v: unknown): SpotState | null => {
  if (!v || typeof v !== "object") return null;
  const { cases, found, missed, seed } = v as SpotState;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  if (!count(cases) || !count(seed) || !Array.isArray(found)) return null;
  if (!missed || typeof missed !== "object") return null;
  if (!Object.values(missed).every(count)) return null;
  const known = (k: string) => KINDS.includes(k as Mistake);
  return {
    cases,
    found: [...new Set(found.filter(known))],
    missed: Object.fromEntries(
      Object.entries(missed).filter(([k]) => known(k))
    ),
    seed,
  };
};
export const spotComplete = (s: SpotState) =>
  KINDS.every((k) => s.found.includes(k));

// worked example, then guided (Gate, one mistake, you're told), then on your
// own (both ports, maybe none), then everything mixed
export const level = (cases: number): Level =>
  cases === 0 ? "example" : cases < 4 ? "guided" : cases < 9 ? "solo" : "mixed";

// a small seeded generator, so a case can be rebuilt from the saved state
const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
type Rand = () => number;
const pick = <T>(r: Rand, xs: T[]) => xs[Math.floor(r() * xs.length)];

// which situations each mistake can happen in
const IN: Record<Mistake, Situation[]> = {
  port: ["all", "partial", "carveto", "skip", "airport", "airport-veto"],
  shift: ["all", "partial", "carveto", "skip", "airport", "airport-veto"],
  ampm: ["all", "partial", "carveto", "skip", "airport", "airport-veto"],
  lane: ["all", "partial", "carveto", "skip"],
  "airport-lane": ["airport", "airport-veto"],
  number: ["carveto", "skip", "airport", "airport-veto"],
  "number-mixed": ["all", "partial"],
  "person-dup": ["all", "partial"],
  "person-total": ["all", "partial"],
  "person-blank": ["all", "partial"],
  "veto-missing": ["partial"],
  "veto-wrong": ["partial"],
  "veto-extra": ["all"],
  carveto: ["carveto"],
  skip: ["skip"],
  "airport-veto": ["airport-veto"],
  "airport-carveto": ["airport-veto"],
  missing: ["all", "partial"],
  extra: ["carveto"],
};
const STACK: Mistake[] = ["extra", "missing"]; // planted on their own
const GUIDED: Mistake[] = [
  "port",
  "shift",
  "lane",
  "number",
  "carveto",
  "person-blank",
];

interface Draft extends Case {
  decliner: number; // index of the form of whoever declined, -1 = none
}

const other = <T>(r: Rand, xs: T[], not: T) =>
  pick(
    r,
    xs.filter((x) => x !== not)
  );

// spoil one thing; null when this case has no room for that mistake
const spoil = (r: Rand, c: Draft, kind: Mistake): Planted | null => {
  const taken = (i: number, field: Where) =>
    c.planted.some((p) => p.field === field && p.forms.includes(i));
  const free = (field: Where) =>
    c.forms.map((_, i) => i).filter((i) => !taken(i, field));
  const at = (field: Where, i: number | undefined): Planted | null =>
    i === undefined || taken(i, field) ? null : { field, forms: [i], kind };
  const any = (field: Where) => at(field, pick(r, free(field)));
  const n = c.forms.length;
  const d = c.decliner;
  let p: Planted | null = null;
  switch (kind) {
    case "port":
      p = any("port");
      if (p)
        c.forms[p.forms[0]].port = pick<FormFields["port"]>(r, [
          "",
          c.gate ? "Airport" : "Gate",
          "BxB",
        ]);
      break;
    case "shift": {
      p = any("shift");
      const day = (s: string) => s.slice(0, 2);
      if (p)
        c.forms[p.forms[0]].shift = pick(r, [
          "",
          pick(
            r,
            Object.keys(SHIFTS).filter((s) => day(s) !== day(c.shift))
          ),
        ]);
      break;
    }
    case "ampm":
      if (!/[AP]M$/.test(c.shift)) return null;
      p = any("shift");
      if (p)
        c.forms[p.forms[0]].shift = c.shift.endsWith("AM")
          ? c.shift.replace("AM", "PM")
          : c.shift.replace("PM", "AM");
      break;
    case "lane":
      p = any("lane");
      if (p) c.forms[p.forms[0]].lane = pick(r, [null, (c.lane % 5) + 1]);
      break;
    case "airport-lane":
      p = at("lane", 0);
      if (p) c.forms[0].lane = 1 + Math.floor(r() * 5);
      break;
    case "number":
      if (n !== 1) return null;
      p = at("number", 0);
      if (p) c.forms[0].number = pick(r, [null, c.number + 1]);
      break;
    case "number-mixed":
      if (n < 2) return null;
      p = any("number");
      if (p) c.forms[p.forms[0]].number = c.number + c.interval;
      break;
    case "person-dup": {
      if (n < 2) return null;
      const [i, j] = free("person");
      if (j === undefined) return null;
      c.forms[j].person = [c.forms[i].person[0], n];
      p = { field: "person", forms: [i, j], kind };
      break;
    }
    case "person-total":
      if (n < 2) return null;
      p = any("person");
      if (p)
        c.forms[p.forms[0]].person = [c.forms[p.forms[0]].person[0], n + 1];
      break;
    case "person-blank":
      p = any("person");
      if (p) c.forms[p.forms[0]].person = [null, null];
      break;
    case "veto-missing":
      p = at("mark", d);
      if (p) c.forms[d].mark = "";
      break;
    case "veto-wrong":
      p = at("mark", d);
      if (p) c.forms[d].mark = c.forms[d].mark === "Adult" ? "Child" : "Adult";
      break;
    case "veto-extra":
      p = any("mark");
      if (p) c.forms[p.forms[0]].mark = "Adult";
      break;
    case "carveto":
      p = at("mark", 0);
      if (p)
        c.forms[0].mark = pick<FormFields["mark"]>(r, ["", "Adult", "Skip"]);
      break;
    case "skip":
      p = at("mark", 0);
      if (p)
        c.forms[0].mark = pick<FormFields["mark"]>(r, ["", "Vehicle Veto"]);
      break;
    case "airport-veto":
      p = at("mark", 0);
      if (p) c.forms[0].mark = "";
      break;
    case "airport-carveto":
      p = at("mark", 0);
      if (p) c.forms[0].mark = "Vehicle Veto";
      break;
    case "missing": {
      if (n < 2) return null;
      const i = Math.floor(r() * n);
      c.forms.splice(i, 1);
      c.blank.splice(i, 1);
      p = { field: "missing", forms: [], kind };
      break;
    }
    case "extra":
      for (let i = 0; i < 2; i++) {
        c.forms.push({ ...c.forms[0] });
        c.blank.push(true);
      }
      p = { field: "extra", forms: [], kind };
      break;
  }
  if (p) c.planted.push(p);
  return p;
};

// the stack as it should be
const draft = (
  r: Rand,
  situation: Situation,
  shift: string,
  people: number
): Draft => {
  const gate = !situation.startsWith("airport");
  const interval = pick(r, [2, 3, 4, 5]);
  const number = interval * (2 + Math.floor(r() * 12));
  const lane = 1 + Math.floor(r() * 5); // only 1–5 are sampled
  const base: FormFields = {
    lane: gate ? lane : null,
    mark: "",
    number,
    person: [null, null],
    port: gate ? "Gate" : "Airport",
    shift,
  };
  const c: Draft = {
    blank: [false],
    decliner: -1,
    forms: [{ ...base }],
    gate,
    interval,
    lane,
    number,
    planted: [],
    shift,
    story: "",
    want: [],
  };
  const crowd = (n: number) => {
    c.forms = Array.from({ length: n }, (_, i) => ({
      ...base,
      person: [i + 1, n],
    }));
    c.blank = c.forms.map(() => false);
  };
  const veh = `Vehicle ${number} on your clicker.`;
  switch (situation) {
    case "all":
      crowd(people);
      c.story =
        people === 1
          ? `${veh} The driver, on their own, filled out the survey.`
          : `${veh} ${people} people, and all of them filled out the survey.`;
      break;
    case "partial": {
      const n = Math.max(people, 2);
      crowd(n);
      const child = r() < 0.4;
      c.decliner = Math.floor(r() * n);
      c.forms[c.decliner].mark = child ? "Child" : "Adult";
      c.blank[c.decliner] = true;
      c.story = `${veh} ${n} people: ${child ? "a young child" : "one adult"} declined, and ${n === 2 ? "the other" : "the others"} filled it out.`;
      break;
    }
    case "carveto":
      c.forms[0].mark = "Vehicle Veto";
      c.blank = [true];
      c.story = `${veh} ${Math.max(people, 2)} people, and every one of them declined.`;
      break;
    case "skip":
      c.forms[0].mark = "Skip";
      c.blank = [true];
      c.story = `${veh} Your Shift Lead had you skip it to keep traffic moving.`;
      break;
    case "airport":
      c.story = `A passenger with interval card ${number} filled out the survey.`;
      break;
    case "airport-veto":
      c.forms[0].mark = "Adult";
      c.blank = [true];
      c.story = `An adult passenger with interval card ${number} declined.`;
      break;
  }
  c.want = c.forms.map((f) => f.mark);
  return c;
};

export const makeCase = (s: SpotState): Case => {
  const r = rng(s.seed + s.cases * 7919);
  const lvl = level(s.cases);
  const unfound = KINDS.filter((k) => !s.found.includes(k));
  const pool = (lvl === "guided" || lvl === "example" ? GUIDED : KINDS).filter(
    (k) => unfound.includes(k)
  );
  // aim at something not caught yet, slips first
  const target =
    pool
      .map((k) => [k, (s.missed[k] ?? 0) + r()] as const)
      .sort((a, b) => b[1] - a[1])[0]?.[0] ??
    pick(r, lvl === "guided" || lvl === "example" ? GUIDED : KINDS);
  // now and then on your own there is nothing wrong
  const count =
    lvl === "solo" && s.cases % 4 === 3
      ? 0
      : STACK.includes(target) || lvl === "guided" || lvl === "example"
        ? 1
        : lvl === "solo"
          ? 1 + Math.floor(r() * 2)
          : 1 + Math.floor(r() * 3);
  const situation = pick(
    r,
    IN[target].filter(
      (x) =>
        !((lvl === "guided" || lvl === "example") && x.startsWith("airport"))
    )
  );
  const shift = pick(
    r,
    Object.keys(SHIFTS).filter((x) => target !== "ampm" || /[AP]M$/.test(x))
  );
  const needsTwo = ["missing", "number-mixed", "person-dup", "person-total"];
  const people = needsTwo.includes(target)
    ? 2 + Math.floor(r() * 2)
    : 1 + Math.floor(r() * 3);
  const c = draft(r, situation, shift, people);
  if (count) {
    spoil(r, c, target);
    const more = KINDS.filter(
      (k) => k !== target && !STACK.includes(k) && IN[k].includes(situation)
    )
      .map((k) => [k, (unfound.includes(k) ? 1 : 0) + r()] as const)
      .sort((a, b) => b[1] - a[1]);
    for (const [k] of more) {
      if (c.planted.length >= count) break;
      spoil(r, c, k);
    }
  }
  const { decliner: _, ...out } = c;
  return out;
};

// a tap on one part of one form (or on the stack): which mistake it catches
export const caught = (c: Case, field: Where, form = -1) =>
  c.planted.findIndex(
    (p) => p.field === field && (form < 0 || p.forms.includes(form))
  );

// done checking: what was caught counts (unless found by tapping everything),
// what was missed comes back sooner
export const MAX_WRONG = 2;
export const record = (
  s: SpotState,
  c: Case,
  got: number[],
  wrong: number
): SpotState => {
  const found = new Set(s.found);
  const missed = { ...s.missed };
  c.planted.forEach((p, i) => {
    if (got.includes(i) && wrong <= MAX_WRONG) found.add(p.kind);
    else if (!got.includes(i)) missed[p.kind] = (missed[p.kind] ?? 0) + 1;
  });
  return { ...s, cases: s.cases + 1, found: [...found], missed };
};
