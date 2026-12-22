import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Behavioral Standards",
  purpose: "The agreement every volunteer signs before taking part.",
  who: "You, for yourself.",
  how: {
    "Sign agreement":
      "Tick the box, then sign. This checks the item off your checklist.",
    "Decline agreement": "Records that you declined and signs you out.",
  },
});
