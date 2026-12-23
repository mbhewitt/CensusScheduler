// Server-only (#817): the answer key never ships to the browser.
import ANSWERS from "@/lib/trainingAnswers.json";
import WHY from "@/lib/trainingWhy.json";
import type { Course, IQuestion, IQuiz } from "@/components/types/training";

const KEY: Record<string, Record<string, number>> = ANSWERS;
const EXPLAIN: Record<string, Record<string, string>> = WHY;

export const explain = (slug: string, q: IQuestion) =>
  EXPLAIN[slug]?.[q.id] ?? q.why ?? null;

// one quick check (retrieval practice): the answer and why, straight away
export const checkQuestion = (
  slug: string,
  q: IQuestion,
  choiceId: number
) => {
  const answer = KEY[slug]?.[q.id] ?? null;
  return { answer, correct: answer === choiceId, why: explain(slug, q) };
};

export const courseQuizzes = (course: Course): IQuiz[] => [
  ...course.sections.flatMap((s) => s.quizzes),
  ...(course.ungroupedQuizzes ?? []),
];

// answers = { questionId: choiceId }. Every question must be right to pass,
// as in Hive (retries are unlimited).
export const gradeQuiz = (
  slug: string,
  quiz: IQuiz,
  answers: Record<string, unknown>
) => {
  const key = KEY[slug] ?? {};
  const results = Object.fromEntries(
    quiz.questions.map((q) => [
      q.id,
      key[q.id] !== undefined && Number(answers[q.id]) === key[q.id],
    ])
  );
  const why = Object.fromEntries(
    quiz.questions.flatMap((q) => {
      const text = explain(slug, q);
      return text ? [[q.id, text]] : [];
    })
  );
  return { passed: Object.values(results).every(Boolean), results, why };
};
