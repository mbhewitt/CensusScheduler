import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Volunteers",
  purpose: "Every volunteer with a summary of their shifts.",
  who: "Admins.",
  how: {
    "Search and filter": "Find a person by name, or narrow the list.",
    "Attended, Absent and Remaining":
      "Shifts worked, shifts missed and shifts still to come.",
    "Census Shift Points (CSP)": "The CSP column: the total for their shifts.",
    Notes: "Marks a person who has notes on their account.",
    "A row": "Tap it to open the person's account.",
  },
});
