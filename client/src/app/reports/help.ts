import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Reports",
  purpose: "The published Black Rock City (BRC) Census reports.",
  who: "Anyone, signed in or not.",
  how: {
    "A report":
      "Tap it to read it here. Reports are stored in the app, so they open without an internet connection.",
    "Links under the list":
      "Off playa only: older reports and related tools on the internet.",
  },
});
