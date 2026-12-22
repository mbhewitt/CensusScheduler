import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Training confirmation",
  purpose: "Records that you finished a course.",
  who: "Anyone who is signed in.",
  how: {
    Confirm: "Saves the completion on your account.",
    "Back to the course": "Leaves without confirming.",
  },
  after:
    "The course checks off on your checklist. You can read it again from there at any time.",
});
