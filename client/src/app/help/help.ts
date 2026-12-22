import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Help",
  purpose: "Help for every page and the tablet quick reference.",
  who: "Anyone, signed in or not.",
  how: {
    "A section": "Tap it to open it.",
    "? in the top bar": "On any page, opens the help for that page.",
    Print: "Prints the whole manual, or only the tablet guide.",
  },
});
