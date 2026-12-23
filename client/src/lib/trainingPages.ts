// #954: a course as Hive shows it, one page per blurb, read in order.
// Pure (client + server); tests in tests/unit/trainingPages.test.ts.
import type { Course, IBlock, INode, IQuiz } from "@/components/types/training";

export interface TrainingPage {
  audio: INode["audio"];
  blocks: IBlock[];
  contentSlug: string; // op_content slug for in-app edits (#906)
  id: number; // the Hive id; the page's URL is /training/<course>/<id>
  image: null | string;
  kind: "lesson" | "overview" | "quiz" | "section";
  minutes: number; // rough time to read it (or answer it)
  quiz?: IQuiz;
  section: null | string; // the section title it sits under, for the outline
  title: string;
}

// ponytail: 200 words a minute, half a minute a question; audio not counted.
// Measure real page times if the estimate proves far off.
const NOT_PROSE = new Set(["href", "kind", "src", "type"]);
export const pageMinutes = (blocks: IBlock[], questions = 0) => {
  let words = 0;
  JSON.stringify(blocks, (key, value) => {
    if (typeof value === "string" && !NOT_PROSE.has(key))
      words += value.split(/\s+/).filter(Boolean).length;
    return value;
  });
  return words / 200 + questions / 2;
};

// practice quizzes (#1143) are not something "left" to do
export const isOptional = (page: object) =>
  "optional" in page && !!page.optional;

// " · about N min left", or null once everything is done
export const minutesLeft = (
  pages: Pick<TrainingPage, "id" | "minutes">[],
  done: Set<number>
) => {
  const left = pages.filter((p) => !done.has(p.id) && !isOptional(p));
  if (!left.length) return null;
  const minutes = Math.ceil(left.reduce((sum, p) => sum + p.minutes, 0));
  return ` · about ${Math.max(1, minutes)} min left`;
};

export const coursePages = (course: Course): TrainingPage[] => {
  const pages: (Omit<TrainingPage, "audio" | "contentSlug" | "minutes"> & {
    audio?: INode["audio"];
  })[] = [];
  if (course.overview)
    pages.push({
      ...course.overview,
      kind: "overview",
      section: null,
    });
  for (const s of course.sections) {
    // a section's own text (e.g. Closing the Shift has no lessons) is a page
    if (s.blocks.length)
      pages.push({ ...s, kind: "section", section: s.title });
    for (const l of s.lessons)
      pages.push({ ...l, kind: "lesson", section: s.title });
    for (const q of s.quizzes)
      pages.push({ ...q, kind: "quiz", quiz: q, section: s.title });
  }
  for (const l of course.ungroupedLessons ?? [])
    pages.push({ ...l, kind: "lesson", section: null });
  for (const q of course.ungroupedQuizzes ?? [])
    pages.push({ ...q, kind: "quiz", quiz: q, section: null });
  return pages.map(
    ({ audio, blocks, id, image, kind, quiz, section, title }) => ({
      audio: audio ?? [],
      blocks,
      // the overview kept its pre-#954 slug so published edits still apply
      contentSlug: `training.${course.slug}.${kind === "overview" ? "overview" : id}`,
      id,
      image,
      kind,
      minutes: pageMinutes(blocks, quiz?.questions.length),
      ...(quiz ? { quiz } : {}),
      section,
      title,
    })
  );
};

// Pages open up to and including the first one not done (locked in order,
// Chipper 2026-12-01). -1 = everything done.
export const firstOpen = (pages: TrainingPage[], done: Set<number>) =>
  pages.findIndex((p) => !done.has(p.id));
export const isOpen = (
  pages: TrainingPage[],
  done: Set<number>,
  index: number
) => {
  const f = firstOpen(pages, done);
  return f === -1 || index <= f;
};

// the outline rows only (no page bodies), for the course page and Back/Next
export const outlineOf = (course: Course) =>
  coursePages(course).map(
    ({ audio: _a, blocks: _b, quiz: _q, ...row }) => row // eslint-disable-line @typescript-eslint/no-unused-vars
  );
