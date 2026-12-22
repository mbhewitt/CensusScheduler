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
      "One Gate Road shift from Census Lab and back, with a quick decision at each stop.",
    courses: ["random-sampling"],
    href: "/training/shift-walkthrough",
    title: "Walk through a sampling shift",
  },
];
