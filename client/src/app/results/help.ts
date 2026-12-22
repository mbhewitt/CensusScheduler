import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Results",
  purpose: "Results for forms and the lead shift schedule, in one place.",
  who: "Anyone signed in sees only what they are allowed to.",
  how: {
    View: "Choose which form's answers, or the lead shift preferences and schedule, to look at.",
  },
});
