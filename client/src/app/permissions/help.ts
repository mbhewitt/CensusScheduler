import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Permissions",
  purpose: "Who may do what in the app.",
  who: "Admins.",
  how: {
    "Allow and Add":
      "Let a role, or a group such as anyone signed in or people on the same shift, do one thing.",
    Remove:
      "Takes a line away. Someone may still do the thing if another line allows it.",
    "Roles that include other roles":
      "Holding the first role counts as holding the second too.",
  },
  after:
    "Changes apply at once and are kept in the history. Admins always keep this page.",
});
