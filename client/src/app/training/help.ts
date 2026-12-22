import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Training",
  purpose: "The training courses and the Random Sampling practice game.",
  who: "Anyone can read the courses. Sign in to have a completion recorded.",
  how: {
    "Which course do I need?":
      "Your checklist lists the courses your shifts need.",
    "A course": "Tap it to read its lessons and answer its quizzes.",
    "Open the Census Community on Hive":
      "The same training on Burning Man Hive. It needs an internet connection.",
    "Random Sampling practice game":
      "Practice for Gate and Airport sampling shifts.",
  },
});
