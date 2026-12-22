import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Shifts",
  purpose:
    "Every shift, day by day, with how many places are filled and the ones you are signed up for marked.",
  who: "Anyone can look. Sign in to sign up.",
  how: {
    "A shift":
      "Shows the time, the places filled and the Census Shift Points (CSP), the measure of shift work that camping and early-entry requirements use. Tap it to open it and sign up.",
    "✓ You're signed up": "Marks a shift you are on. Remove drops it.",
    Filter:
      "Choose what is listed: Timeline (past or coming), Type, Date and Availability, or only My Shifts. Reset all filters shows everything again. These never change anyone's shifts.",
    "Full — no open spots": "Every place is taken.",
    Canceled: "The shift will not happen.",
  },
});
