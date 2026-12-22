import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Publishing",
  purpose: "When shifts and forms open and close.",
  who: "Admins.",
  how: {
    "Add window":
      "Choose All on-playa shifts or one shift type, the first shift date it covers (Dated from), when it opens and, if wanted, when it closes (Pacific). Volunteers cannot see or sign up for those shifts outside the window; Admins always can.",
    Remove: "Deletes a window.",
    Forms: "Each form with its dates and status.",
  },
  after:
    "When a shift window opens, an announcement goes to Discord and the mailing list. Changes wait on the Drafts page until published.",
});
