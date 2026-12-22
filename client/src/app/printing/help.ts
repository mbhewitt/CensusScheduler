import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Printing",
  purpose: "PDF files to print, made from the sign-ups as they are now.",
  who: "Admins.",
  how: {
    Labels:
      "User labels, sampling bag labels and data entry station labels (Avery 5523 sheets).",
    "Shift Rosters":
      "Pages for Gate, Airport, data entry and Lab Host shifts, daily rosters, small shifts and check-in.",
  },
  after: "Print as close to the shift as you can, so the names are current.",
});
