import { notFound } from "next/navigation";

import { TrainingPageView } from "@/app/training/TrainingCourse";
import { slugToTrainingCode } from "@/lib/training";
import { courseChecks } from "@/lib/trainingChecks";
import { getCourse } from "@/lib/trainingContent";
import { coursePages, outlineOf } from "@/lib/trainingPages";

interface ITrainingPageProps {
  params: Promise<{ pageId: string; slug: string }>;
}

const find = async ({ params }: ITrainingPageProps) => {
  const { pageId, slug } = await params;
  const course = await getCourse(slug);
  if (!course) return null;
  const pages = coursePages(course);
  const index = pages.findIndex((p) => p.id === Number(pageId));
  return index < 0 ? null : { course, index, page: pages[index] };
};

export const generateMetadata = async (props: ITrainingPageProps) => {
  const found = await find(props);
  return {
    title: found
      ? `Census | ${found.page.title} · ${found.course.title}`
      : "Census | Training",
  };
};

// #954: one page of a course (public, like the outline)
const TrainingPagePage = async (props: ITrainingPageProps) => {
  const found = await find(props);
  if (!found) notFound();
  const { course, index, page } = found;

  return (
    <TrainingPageView
      checks={courseChecks(course)}
      confirmationCode={slugToTrainingCode(course.slug)}
      course={{ slug: course.slug, title: course.title }}
      index={index}
      key={page.id}
      page={page}
      pages={outlineOf(course)}
    />
  );
};

export default TrainingPagePage;
