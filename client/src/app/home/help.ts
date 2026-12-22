import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Public Home page",
  purpose:
    "The front page as visitors see it, so its words can be edited while you are signed in.",
  who: "Admins see it. Admins and content editors edit it.",
  how: {
    Edit: "Opens the text of one block. Save it as a draft, then publish.",
    History: "Shows earlier versions of a block.",
  },
});
