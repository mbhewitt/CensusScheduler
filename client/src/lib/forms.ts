// #844 yearly forms: question/answer shapes and checks, shared by the API and
// the pages (no database imports here).

export const QUESTION_TYPES = {
  text: "Short answer",
  textarea: "Long answer",
  choice: "Pick one",
  checkboxes: "Pick any",
  yesno: "Yes / No",
  scale: "1 to 5",
  ranking: "Rank in order",
  info: "Text only (no answer)",
} as const;
export type QuestionType = keyof typeof QUESTION_TYPES;

export interface IFormQuestion {
  help?: string;
  id: string;
  label: string;
  options?: string[];
  // choice / checkboxes: also offer "Other: ___" (answer stored as "Other: …")
  other?: boolean;
  required?: boolean;
  // branching: only shown when earlier question `id` is answered `equals`
  // (checkboxes: ticked it). Hidden questions aren't required or saved.
  showIf?: { equals: string; id: string };
  type: QuestionType;
}
export type FormAnswer = string | string[];
export type FormAnswers = Record<string, FormAnswer>;

// #845 / #846: what FormEditors decide per person from the answers
export interface IDecisionOption {
  capacity?: number | null;
  email?: boolean; // email the person when this is chosen
  label: string;
  roleId?: number | null; // granted when chosen, removed when changed away
  value: string;
}
export interface IFormDecision {
  key: string;
  label: string;
  options: IDecisionOption[];
}

export interface IForm {
  closesAt: string | null;
  decisions: IFormDecision[];
  formId: number;
  hiddenRoleIds: number[];
  intro: string;
  inviteRoleIds: number[];
  // #940 R1: roles that see the results, besides FormEditors
  resultsRoleIds: number[];
  isOpen: boolean;
  opensAt: string | null;
  questions: IFormQuestion[];
  slug: string;
  status: "draft" | "published";
  submittedAt?: string | null;
  title: string;
  year: number;
}

export const SCALE = ["1", "2", "3", "4", "5"];
export const OTHER = "Other: ";
export const YESNO = ["Yes", "No"];
// the fixed choices a question offers, or null for free text
export const choicesOf = (q: IFormQuestion): string[] | null =>
  q.type === "choice" || q.type === "checkboxes" || q.type === "ranking"
    ? (q.options ?? [])
    : q.type === "scale"
      ? SCALE
      : q.type === "yesno"
        ? YESNO
        : null;

// Is q shown, given the answers so far? Follows showIf up the chain, so a
// question under a hidden one is hidden too.
export const isShown = (
  questions: IFormQuestion[],
  answers: FormAnswers,
  q: IFormQuestion,
  depth = 0
): boolean => {
  if (!q.showIf) return true;
  const parent = questions.find((p) => p.id === q.showIf!.id);
  if (!parent || depth > questions.length) return false;
  const a = answers[parent.id];
  const hit = Array.isArray(a)
    ? a.includes(q.showIf.equals)
    : a === q.showIf.equals;
  return hit && isShown(questions, answers, parent, depth + 1);
};

const MAX_TEXT = 5000;

// Drop blank choices (the editor's one-per-line box leaves them while typing).
export const tidyQuestions = (questions: IFormQuestion[]): IFormQuestion[] =>
  questions.map((q) =>
    q.options
      ? { ...q, options: q.options.map((o) => o.trim()).filter(Boolean) }
      : q
  );

// A form's questions as saved by the editor. Returns an error message or null.
export const checkQuestions = (questions: unknown): string | null => {
  if (!Array.isArray(questions)) return "Questions must be a list.";
  const ids = new Set<string>();
  for (const q of questions as IFormQuestion[]) {
    if (!q || typeof q.id !== "string" || !/^[a-z0-9_-]{1,40}$/i.test(q.id))
      return "Every question needs an id.";
    if (ids.has(q.id)) return `Two questions share the id "${q.id}".`;
    ids.add(q.id);
    if (!(q.type in QUESTION_TYPES)) return `Unknown question type ${q.type}.`;
    if (typeof q.label !== "string" || !q.label.trim())
      return "Every question needs its text.";
    if (
      (q.type === "choice" ||
        q.type === "checkboxes" ||
        q.type === "ranking") &&
      (!Array.isArray(q.options) || q.options.filter(Boolean).length < 2)
    )
      return `"${q.label}" needs at least two choices.`;
    if (q.showIf) {
      const parent = (questions as IFormQuestion[]).find(
        (p) => p.id === q.showIf!.id
      );
      if (
        !parent ||
        !ids.has(parent.id) ||
        parent.id === q.id ||
        !choicesOf(parent)?.includes(q.showIf.equals)
      )
        return `"${q.label}": "only show if" must point to a choice of an earlier question.`;
    }
  }
  return null;
};

const ID_RE = /^[a-z0-9_-]{1,40}$/i;
// A form's decisions as saved by the editor. Returns an error message or null.
export const checkDecisions = (decisions: unknown): string | null => {
  if (!Array.isArray(decisions)) return "Decisions must be a list.";
  const keys = new Set<string>();
  for (const d of decisions as IFormDecision[]) {
    if (
      !d ||
      typeof d.key !== "string" ||
      !ID_RE.test(d.key) ||
      keys.has(d.key)
    )
      return "Every decision needs its own id.";
    keys.add(d.key);
    if (typeof d.label !== "string" || !d.label.trim())
      return "Every decision needs a name.";
    if (!Array.isArray(d.options) || d.options.length < 2)
      return `"${d.label}" needs at least two choices.`;
    const values = new Set<string>();
    for (const o of d.options) {
      if (
        !o ||
        typeof o.value !== "string" ||
        !ID_RE.test(o.value) ||
        values.has(o.value)
      )
        return `"${d.label}": every choice needs its own id.`;
      values.add(o.value);
      if (typeof o.label !== "string" || !o.label.trim())
        return `"${d.label}": every choice needs a name.`;
      if (o.roleId != null && !Number.isSafeInteger(o.roleId))
        return `"${o.label}": bad role.`;
      if (
        o.capacity != null &&
        !(Number.isInteger(o.capacity) && o.capacity >= 0)
      )
        return `"${o.label}": capacity is a whole number.`;
    }
  }
  return null;
};

// A volunteer's answers against the form. Unknown question ids are dropped;
// returns { answers } (cleaned) or { error }.
export const checkAnswers = (
  questions: IFormQuestion[],
  raw: unknown
): { answers: FormAnswers } | { error: string } => {
  const given = (raw && typeof raw === "object" ? raw : {}) as FormAnswers;
  const answers: FormAnswers = {};
  for (const q of questions) {
    // questions come in order, so a showIf parent is already in `answers`
    if (q.type === "info" || !isShown(questions, answers, q)) continue;
    const a = given[q.id];
    const choices = choicesOf(q);
    const ok = (x: unknown): x is string =>
      typeof x === "string" &&
      (choices!.includes(x) ||
        (Boolean(q.other) && x.startsWith(OTHER) && x.length > OTHER.length));
    if (q.type === "checkboxes" || q.type === "ranking") {
      // ranking: the options in the volunteer's order, best first
      const picked = Array.isArray(a)
        ? [...new Set(a.filter(ok).map((x) => x.slice(0, MAX_TEXT)))]
        : [];
      if (picked.length) answers[q.id] = picked;
    } else if (typeof a === "string" && a.trim()) {
      if (choices && !ok(a))
        return { error: `"${q.label}": pick one of the choices.` };
      answers[q.id] = a.trim().slice(0, MAX_TEXT);
    }
    if (q.required && answers[q.id] === undefined)
      return { error: `"${q.label}" needs an answer.` };
  }
  return { answers };
};

const DATETIME_RE = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/;

// What is wrong with a change to a form's own fields, or null. The PATCH route
// and the draft save (#1062) share it. A field that isn't there isn't changed.
export const formPatchProblem = (
  body: Record<string, unknown>
): string | null => {
  const { closesAt, decisions, opensAt, questions, status, title } = body;
  if (title !== undefined && (typeof title !== "string" || !title.trim())) {
    return "Title can't be blank.";
  }
  const listProblem =
    (questions === undefined ? null : checkQuestions(questions)) ??
    (decisions === undefined ? null : checkDecisions(decisions));
  if (listProblem) return listProblem;
  if (status !== undefined && status !== "draft" && status !== "published") {
    return "Status is draft or published.";
  }
  for (const v of [opensAt, closesAt]) {
    if (v === undefined || v === null) continue;
    if (!(typeof v === "string" && DATETIME_RE.test(v))) {
      return "Dates look like 2027-01-15 09:00 (Pacific).";
    }
  }
  for (const key of ["inviteRoleIds", "hiddenRoleIds", "resultsRoleIds"]) {
    const v = body[key];
    if (v === undefined) continue;
    if (!Array.isArray(v) || !v.every((id) => Number.isSafeInteger(id))) {
      return "Roles must be a list of role ids.";
    }
  }
  return null;
};
