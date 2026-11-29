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
  type: QuestionType;
}
export type FormAnswer = string | string[];
export type FormAnswers = Record<string, FormAnswer>;

export interface IForm {
  closesAt: string | null;
  formId: number;
  hiddenRoleId: number | null;
  intro: string;
  inviteRoleId: number | null;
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
    if (q.type === "info") continue;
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
