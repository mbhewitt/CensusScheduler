import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Unsubscribe",
  purpose:
    "Turns off Census's automatic emails for your account. The link at the foot of an email brings you here.",
  who: "Anyone who is signed in.",
  how: {
    "Visiting the page":
      "Is enough: it turns emails off and takes you to App settings, where you can turn them back on.",
  },
});
