import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Training course",
  purpose: "One course: its lessons and quizzes.",
  who: "Anyone can read it. Sign in to record that you finished.",
  how: {
    Lessons: "Read them in order.",
    "Check answers": "Marks a quiz. You can try again.",
    "Record my completion":
      "At the end of the course: takes you to a confirmation page.",
  },
  after: "Once you confirm, the course shows as completed on your checklist.",
});
