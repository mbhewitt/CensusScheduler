import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Tablet setup",
  purpose: "Where a scanned setup code lands on the tablet.",
  who: "Whoever is setting up the tablet with a code from an Admin.",
  how: {
    "Next steps":
      "Add the app to the home screen, open it from there and sign in with a passcode.",
    "Code expired":
      "Codes work once and expire quickly. Ask an Admin for a new one.",
  },
});
