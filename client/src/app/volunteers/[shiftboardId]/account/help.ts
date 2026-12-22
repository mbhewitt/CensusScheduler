import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "My profile address",
  purpose:
    "An older address for your details. It now opens your checklist page with My profile on top.",
  who: "Anyone who follows an old link. Admins reach another volunteer's page this way too.",
  how: {
    "My profile":
      "Your names and email, your roles and your tablet passcode. A help button of its own explains each one.",
  },
});
