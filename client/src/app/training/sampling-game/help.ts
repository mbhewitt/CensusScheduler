import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Random Sampling practice",
  purpose:
    "A practice game for Gate and Airport sampling: the clicker, what to say, refusals and the top of the paper form.",
  who: "Anyone signed in. Your progress is saved to your account.",
  how: {
    "Gate and Airport": "Choose which kind of shift to practice.",
    "Wave and click":
      "Follow the interval card to decide whom to count and whom to sample.",
    "You say…": "Pick what to say. More than one answer can be right.",
    Hint: "Helps when you are stuck.",
    Pause: "Stops the game. Your progress is kept.",
  },
  after: "Finishing is recorded on your account.",
});
