// Server-only (#817): the answer key never ships to the browser.
import type { Course, IQuiz } from "@/components/types/training";
import { readAnswerKey } from "@/lib/trainingStore";

export const courseQuizzes = (course: Course): IQuiz[] => [
  ...course.sections.flatMap((s) => s.quizzes),
  ...(course.ungroupedQuizzes ?? []),
];

// answers = { questionId: choiceId }. Every question must be right to pass,
// as in Hive (retries are unlimited).
export const gradeQuiz = async (
  slug: string,
  quiz: IQuiz,
  answers: Record<string, unknown>
) => {
  const key = await readAnswerKey(slug);
  const results = Object.fromEntries(
    quiz.questions.map((q) => [
      q.id,
      key[q.id] !== undefined && Number(answers[q.id]) === key[q.id],
    ])
  );
  return { passed: Object.values(results).every(Boolean), results };
};
