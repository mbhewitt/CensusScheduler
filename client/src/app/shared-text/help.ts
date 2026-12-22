import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Shared text",
  purpose: "Links, addresses and checklists used in more than one place.",
  who: "Anyone signed in can read them. Admins and content editors change them.",
  how: {
    "Shared links and addresses":
      "Edit a value once and every place that uses it follows.",
    "Shift sheet checklists":
      "Printed on the shift lead sheets. One bullet for each checkbox.",
  },
});
