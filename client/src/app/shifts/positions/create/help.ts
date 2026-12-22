import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Create shift position",
  purpose: "A new job that shift types can use.",
  who: "Admins and shift editors.",
  how: {
    Name: "What volunteers see.",
    Critical: "A position that must not go empty.",
    Lead: "The person in it runs the shift.",
    Role: "Only people with this role can sign up.",
    "Hidden from role": "People with this role cannot see the position.",
    Prerequisite: "A training this position needs.",
    "Start and end time offset":
      "Saved with the position. The app does not change any shift time with them today.",
    Details: "What the job involves.",
    "Create shift position": "Saves it.",
  },
  after:
    "The new position waits on the Drafts page until published, then you can add it to a shift type.",
});
