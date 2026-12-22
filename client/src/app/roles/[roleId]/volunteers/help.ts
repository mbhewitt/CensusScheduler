import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Role volunteers",
  purpose: "Who holds one role.",
  who: "Admins.",
  how: {
    "Add volunteer": "Gives the role to someone.",
    "View account": "Opens that person's account.",
    "Remove volunteer": "Takes the role away.",
  },
});
