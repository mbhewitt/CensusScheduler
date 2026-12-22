import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Doodle",
  purpose: "A blank pad to draw on.",
  who: "Anyone, signed in or not.",
  how: {
    Clear: "Wipes the pad. Nothing is saved.",
  },
});
