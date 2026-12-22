import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Create account",
  purpose:
    "Makes a Census account on a tablet for someone who does not have one yet.",
  who: "Anyone, signed in or not.",
  how: {
    "Playa / preferred name": "The name you go by on playa.",
    "Default world name": "Your name outside Black Rock City.",
    Email: "Where Census sends your messages.",
    Location: "Where you can be found, such as your camp.",
    "Passcode / PIN":
      "A 4-digit number, typed twice, for signing in on the Census Lab tablets.",
    "Create account": "Saves the account.",
  },
  after: "You are taken to your checklist.",
});
