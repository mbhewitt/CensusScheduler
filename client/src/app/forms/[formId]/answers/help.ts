import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Form answers",
  purpose: "Totals for each question and every person's answers.",
  who: "Admins and form editors. Some roles may read the results of particular forms.",
  how: {
    "Show people who answered":
      "Narrows the list to one answer to one question.",
    Decision:
      "Record what was decided for a person. Some choices give a role, have a limit, or send an email.",
    Role: "Tick people, choose a role and add it to them.",
    "Download CSV":
      "Saves the answers as a spreadsheet file (comma-separated values, CSV).",
  },
});
