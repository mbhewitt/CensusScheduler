import type { Course, IBlock } from "@/components/types/training";
import { blocksToHtml } from "@/utils/trainingHtml";

const GROUPS = [
  ["steps", "Key steps"],
  ["numbers", "Key numbers"],
  ["call", "Who to call"],
] as const;

// The pocket card: the course's blocks marked "key": "steps" | "numbers" |
// "call", gathered under those three headings. Empty = no card.
export const cardHtml = (course: Course) => {
  const blocks = [
    course.overview,
    ...course.sections.flatMap((s) => [s, ...s.lessons]),
    ...(course.ungroupedLessons ?? []),
  ].flatMap((n) => n?.blocks ?? []) as (IBlock & { key?: string })[];
  return GROUPS.map(([key, title]) => {
    const marked = blocks.filter((b) => b.key === key);
    return marked.length ? `<h3>${title}</h3>${blocksToHtml(marked)}` : "";
  }).join("");
};
