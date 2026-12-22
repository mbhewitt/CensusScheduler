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
      "The Gate Traffic Tamer's job: where to stand, how to signal, and what to do when a vehicle will not stop.",
    courses: ["random-sampling"],
    href: "/training/traffic-tamer",
    title: "Traffic Tamer practice",
  },
];
