import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Update shift position",
  purpose:
    "Changes one job. The change applies to every shift type that uses it.",
  who: "Admins and shift editors.",
  how: {
    "The fields": "The same as on Create shift position.",
    "Update shift position": "Saves it.",
  },
  after: "The change waits on the Drafts page until it is published.",
});
