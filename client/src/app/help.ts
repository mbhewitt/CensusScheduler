import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Home",
  purpose:
    "The front page: what the Black Rock City (BRC) Census is and how to volunteer.",
  who: "Anyone, signed in or not.",
  how: {
    "Sign in to Census":
      "Signs you in with your Burner Profile, the account you use on Burning Man websites. On the Census Lab tablets you sign in with your passcode.",
    "The links on the page":
      "Lead to the Census reports, the Census community on Burning Man Hive and the Census Discord. They need an internet connection.",
    "☰ menu":
      "The button at the top left opens the menu: Shifts, Training, Reports, Help, Contact and, once you sign in, the other pages open to you.",
  },
  after: "After you sign in, your checklist shows what to do next.",
});
