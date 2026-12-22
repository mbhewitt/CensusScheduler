import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Create shift type",
  purpose: "A new kind of shift, with its jobs and times.",
  who: "Admins and shift editors.",
  how: {
    Name: "What volunteers see.",
    Category: "The group it belongs to.",
    Details: "The description shown on every shift of this type.",
    "Off playa": "A meeting or other shift away from the event.",
    "Check in by default":
      "New sign-ups count as turned up unless someone says otherwise.",
    Positions: "The jobs on this kind of shift.",
    Times:
      "Each date and time it runs, with places and Census Shift Points (CSP) for each position.",
    "Create shift type": "Saves it.",
  },
  after: "It waits on the Drafts page until published.",
});
