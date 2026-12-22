import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Edit form",
  purpose: "A form's text, questions, dates, who it is for and its decisions.",
  who: "Admins and form editors.",
  how: {
    "Title and Introduction": "Shown above the questions.",
    "Opens and Closes": "When volunteers can fill the form in.",
    "Only for roles and Hidden from roles":
      "Who gets the form, and who never sees it.",
    "Who sees results":
      "Roles that may read the answers, besides form editors.",
    "Add a question":
      "Choose a type and choices. Required makes an answer necessary. Only show if… hides a question until an earlier answer matches.",
    Decisions:
      "What the editors decide for each person on the Answers page. Volunteers never see these here.",
    "Save, Preview and Publish":
      "Save keeps your work, Preview shows the form as volunteers will see it, Publish opens it. Back to draft closes it.",
  },
  after:
    "Changes to a published form wait on the Drafts page until they are published.",
});
