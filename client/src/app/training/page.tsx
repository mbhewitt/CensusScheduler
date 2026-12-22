import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { Training } from "@/app/training/Training";
import { mayReadAllTraining, OPEN_COURSE } from "@/lib/trainingAccess";
import { getCourseIndex } from "@/lib/trainingContent";

export const metadata = {
  title: "Census | Training",
};

const TrainingPage = async () => {
  // On-playa anyone can review the bundled courses. Off-playa a signed-out
  // visitor gets Welcome, and the other courses as titles only (#992).
  const mayReadAll = mayReadAllTraining(
    Object.fromEntries(
      (await cookies()).getAll().map((c) => [c.name, c.value])
    )
  );
  const courses = await getCourseIndex();
  if (courses.length === 0) notFound();

  if (mayReadAll) return <Training courses={courses} />;

  return (
    <Training
      courses={courses.filter((c) => c.slug === OPEN_COURSE)}
      signInTitles={courses
        .filter((c) => c.slug !== OPEN_COURSE)
        .map((c) => c.title)}
    />
  );
};

export default TrainingPage;
