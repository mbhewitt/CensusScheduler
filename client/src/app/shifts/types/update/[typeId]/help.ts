import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Update shift type",
  purpose: "Changes a kind of shift, its jobs and its times.",
  who: "Admins and shift editors.",
  how: {
    Name: "What volunteers see.",
    Category: "The group it belongs to.",
    "Hidden from role":
      "People with this role cannot see or be signed up for this kind of shift.",
    Details: "The description shown on every shift of this type.",
    Core: "Saved with the shift type. Nothing in the app acts on it today.",
    "Off playa": "A meeting or other shift away from the event.",
    "Check in by default":
      "New sign-ups count as turned up unless someone says otherwise.",
    Positions: "The jobs on this kind of shift.",
    Times:
      "Each date and time it runs, with places and Census Shift Points (CSP) for each position.",
    "Update shift type": "Saves your changes.",
  },
  after:
    "Changes wait on the Drafts page until published. Changing the day or time of a shift emails the people on it; cancelling it does too.",
});
