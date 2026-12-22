import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Signing in",
  purpose:
    "A short stop while your Burner Profile login finishes. You do not need to do anything.",
  who: "Anyone, signed in or not.",
  how: {
    "If it does not move on":
      "Go back to Sign in and try again. If it keeps failing, use the Contact page.",
  },
});
