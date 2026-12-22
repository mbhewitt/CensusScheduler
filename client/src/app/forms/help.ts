import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Forms",
  purpose: "Every yearly form, with its status.",
  who: "Admins and form editors.",
  how: {
    "New form":
      "Give it a short name, year and title. Questions are copied from the latest earlier year of the same short name.",
    Edit: "Opens the form's text, questions and dates.",
    Answers: "Opens what people answered.",
    Status:
      "Draft forms can be previewed; published forms are open between their dates.",
  },
});
