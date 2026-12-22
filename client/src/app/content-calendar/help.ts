import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Content calendar",
  purpose:
    "The text that has to be updated every year: who owns it, when it is due and when it is released.",
  who: "Admins, content editors and form editors.",
  how: {
    "Add entry":
      "What it is, the page it is on, its owner, the date to update it by and the release date and time (Pacific).",
    Status: "To do, Draft, In review or Published.",
    "Copy to next year":
      "The Copy button starts next year's calendar from this year's entries.",
    "Checklist item to hide until release":
      "Keeps an item off volunteers' checklists until its release.",
  },
  after:
    "The owner gets an email a week before the update date and on the day.",
});
