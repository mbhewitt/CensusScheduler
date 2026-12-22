import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Dates",
  purpose: "The event days that shifts and requirements use.",
  who: "Admins.",
  how: {
    "Create date": "Adds a day with its short name.",
    "Update date": "Changes a day. Shifts on it follow.",
    "Delete date": "Removes a day.",
  },
});
