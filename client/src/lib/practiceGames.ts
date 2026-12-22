// The practice games, listed on /training and on the courses they belong to.
export interface PracticeGame {
  blurb: string;
  courses: string[]; // course slugs that link to it
  href: string;
  title: string;
}

export const PRACTICE_GAMES: PracticeGame[] = [
  {
    blurb:
      "Practice the clicker, the script, refusals and the top of the form at Gate and the Airport.",
    courses: ["random-sampling"],
    href: "/training/sampling-game",
    title: "Random Sampling practice game",
  },
  {
    blurb:
      "Put a sampling shift in order, from arriving at Census Lab to closing out.",
    courses: ["random-sampling"],
    href: "/training/shift-timeline",
    title: "Shift timeline practice",
  },
];
