import type { RowDataPacket } from "mysql2";
import { notFound } from "next/navigation";

import { TrainingCourse } from "@/app/training/TrainingCourse";
import { slugToTrainingCode } from "@/lib/training";
import { cardHtml } from "@/lib/trainingCard";
import { getCourse } from "@/lib/trainingContent";
import { outlineOf } from "@/lib/trainingPages";
import { pool } from "lib/database";

interface ITrainingCoursePageProps {
  params: Promise<{ slug: string }>;
}

export const generateMetadata = async ({
  params,
}: ITrainingCoursePageProps) => {
  const { slug } = await params;
  const course = await getCourse(slug);

  return { title: course ? `Census | ${course.title}` : "Census | Training" };
};

// A trainer's published card, if there is one: rendered here so the saved
// offline copy of the page has it. No database = the generated card.
const publishedCard = async (slug: string) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT html FROM op_content WHERE slug = ? AND valid_to IS NULL AND NOT is_draft",
      [`training.${slug}.card`]
    );
    return rows[0]?.html as string | undefined;
  } catch {
    return undefined;
  }
};

const TrainingCoursePage = async ({ params }: ITrainingCoursePageProps) => {
  // Who may read training is decided in the middleware (lib/trainingAccess).
  // This HTML must not name who is signed in: the browser keeps a copy of it for
  // reading offline, and Lab tablets are shared (PocketCard, public/sw.js).
  const { slug } = await params;
  const course = await getCourse(slug);

  if (!course) notFound();

  // Drives the "Record my completion" button at the end of the course, which
  // hands off to the existing /training/confirmation/[code] flow.
  const confirmationCode = slugToTrainingCode(slug);

  // Role (position-specific) courses also point back to Basics, which comes
  // after Welcome and before them.
  const isRoleCourse = !["welcome", "basics"].includes(slug);
  const basicsHiveUrl = isRoleCourse
    ? (await getCourse("basics"))?.sourceUrl
    : null;

  return (
    <TrainingCourse
      course={{
        slug: course.slug,
        sourceUrl: course.sourceUrl,
        title: course.title,
      }}
      pages={outlineOf(course)}
      confirmationCode={confirmationCode}
      basicsHiveUrl={basicsHiveUrl}
      isRoleCourse={isRoleCourse}
      cardHtml={(await publishedCard(course.slug)) ?? cardHtml(course)}
    />
  );
};

export default TrainingCoursePage;
