// Quick checks (retrieval practice, #842): which question of the course's quiz
// bank is asked after which page. Pure; tests in tests/unit/trainingChecks.test.ts.
import type { Course, IQuestion } from "@/components/types/training";
import { coursePages, type TrainingPage } from "@/lib/trainingPages";

export const MAX_CHECKS_PER_PAGE = 3;

export type TrainingCheck = Pick<
  IQuestion,
  "choices" | "id" | "image" | "text"
> & { after: number };

// A question's "after" names the page it follows. Without one it goes after the
// last page of its section, so nothing is asked before it has been read.
export const courseChecks = (course: Course): TrainingCheck[] => {
  const pages = coursePages(course);
  const reading = pages.filter((p) => p.kind !== "quiz");
  const used = new Map<number, number>();
  const checks: TrainingCheck[] = [];
  const bank = pages.flatMap((quizPage: TrainingPage) =>
    (quizPage.quiz?.questions ?? []).map((q) => ({ q, quizPage }))
  );
  const tagged = (q: IQuestion) => reading.some((p) => p.id === q.after);
  // tagged questions get the slots first
  for (const { q, quizPage } of [
    ...bank.filter(({ q }) => tagged(q)),
    ...bank.filter(({ q }) => !tagged(q)),
  ]) {
    const near = reading.filter((p) => p.section === quizPage.section);
    const after = tagged(q)
      ? q.after!
      : (quizPage.section === null ? reading : near).at(-1)?.id;
    if (after === undefined) continue;
    const n = used.get(after) ?? 0;
    if (n >= MAX_CHECKS_PER_PAGE) continue;
    used.set(after, n + 1);
    // no answer and no explanation: those stay on the server (#817)
    const { choices, id, image, text } = q;
    checks.push({ after, choices, id, image, text });
  }
  return checks;
};

// The queue of missed questions: each comes back a page or more later, until
// it is answered right.
export interface Missed {
  at: number; // page index where it was last missed
  id: number;
}
export const dueAgain = (
  missed: Missed[],
  index: number,
  lastIndex: number,
  skip: Set<number>,
  limit = 2
) => {
  const due = missed.filter(
    (m) =>
      !skip.has(m.id) &&
      // one page in between, except that the last page takes whatever is left
      (m.at <= index - 2 || (index === lastIndex && m.at < index))
  );
  return (index === lastIndex ? due : due.slice(0, limit)).map((m) => m.id);
};
