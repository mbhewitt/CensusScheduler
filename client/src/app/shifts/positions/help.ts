import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Shift positions",
  purpose: "The jobs a shift can have.",
  who: "Admins and shift editors.",
  how: {
    "Create shift position": "Opens the position form.",
    "Update shift position": "Changes a position everywhere it is used.",
    "Delete shift position": "Removes it. The box lists what uses it.",
  },
  after: "Changes wait on the Drafts page until they are published.",
});
