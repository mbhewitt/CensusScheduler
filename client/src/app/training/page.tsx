import { notFound } from "next/navigation";

import { Training } from "@/app/training/Training";
import { getCourseIndex } from "@/lib/trainingContent";

export const metadata = {
  title: "Census | Training",
};

const TrainingPage = async () => {
  // Who may read training is decided in the middleware (lib/trainingAccess).
  const courses = await getCourseIndex();
  if (courses.length === 0) notFound();

  return <Training courses={courses} />;
};

export default TrainingPage;
