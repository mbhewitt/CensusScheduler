import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Reset passcode",
  purpose: "Sets a new tablet passcode for someone who forgot theirs.",
  who: "Admins and people allowed to reset passcodes.",
  how: {
    "Playa name or default world name":
      "Search for the person, then choose them.",
    Reset: "Choose the new 4-digit passcode together with the person.",
  },
});
