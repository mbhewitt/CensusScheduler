import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Sign in",
  purpose: "Where you sign in to Census.",
  who: "Anyone, signed in or not.",
  how: {
    "Sign in":
      "Off playa, sends you to your Burner Profile to log in, then brings you back.",
    "Name and passcode":
      "Only on a Census Lab tablet: pick your name, type your 4-digit passcode, then tap Sign in. You set the passcode yourself, in My profile.",
    "Create account":
      "Only on a Census Lab tablet: for someone who has no Census account yet.",
  },
  after: "You land on your checklist, or on the page you were trying to open.",
});
