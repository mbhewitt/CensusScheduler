import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Shift types",
  purpose: "The kinds of shift Census runs.",
  who: "Admins and shift editors.",
  how: {
    "Create shift type": "Opens the shift type form.",
    "Update shift type": "Changes its description, positions and times.",
    "Delete shift type":
      "Removes it. The box lists the positions and times that go with it.",
  },
  after: "Changes wait on the Drafts page until they are published.",
});
