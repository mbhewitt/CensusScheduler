import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Survey reminders",
  purpose:
    "Calendar reminders so you remember the Black Rock City (BRC) Census survey after the event.",
  who: "Anyone, signed in or not.",
  how: {
    "A reminder link": "Downloads a calendar file. Open it and tap Add.",
    "QR code": "Scan it with a phone to add a reminder directly.",
  },
});
