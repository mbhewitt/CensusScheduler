import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Roles",
  purpose: "The roles volunteers can hold, and who holds them.",
  who: "Admins.",
  how: {
    "Create role": "Adds a role.",
    "View volunteers": "Opens the list of people with the role.",
    "Update role": "Renames it or changes its settings.",
    "Delete role": "Removes the role. The box lists who would lose it.",
  },
  after: "Changes to roles wait on the Drafts page until they are published.",
});
