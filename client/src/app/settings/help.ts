import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Admin settings",
  purpose: "Settings for testing the app.",
  who: "Admins.",
  how: {
    "Developer mode":
      "Lets you see the app as another kind of account, or at another date and time, in this browser only.",
    "Reset settings": "Puts developer mode back to normal.",
  },
});
