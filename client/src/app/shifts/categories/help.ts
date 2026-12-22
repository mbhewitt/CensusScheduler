import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Shift categories",
  purpose: "The groups that shift types belong to.",
  who: "Admins and shift editors.",
  how: {
    "Create shift category": "A name and a department.",
    "Update shift category": "Renames it or moves it.",
    "Delete shift category": "Removes it. The box lists what uses it.",
  },
  after: "Changes wait on the Drafts page until they are published.",
});
