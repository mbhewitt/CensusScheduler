import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Shift detail",
  purpose: "One shift: when it is, what to expect and who is on it.",
  who: "Anyone signed in can sign up. The shift lead and Admins can also manage the people on it.",
  how: {
    "Details, Meal and Notes":
      "What the shift involves, any meal that goes with it, and notes for this time. A line with nothing to say is left out.",
    "Add this shift":
      "Signs you up: choose a position, then confirm. If the shift needs training you are asked to choose a training time.",
    "Share this shift": "Sends a link to this shift to someone else.",
    Positions: "Each job on the shift and how many places are filled.",
    "Check in":
      "The switch by a name records that the person turned up. The shift lead and Admins use it. On playa, signed-in volunteers can use it from an hour before the shift until two hours after it ends, and a Census Lab tablet with nobody signed in from 30 minutes before the start until 30 minutes after it.",
    "Add volunteer":
      "Adds someone else to the shift. For the shift lead and Admins; on playa, signed-in volunteers can also do it around the time of the shift.",
    "Remove volunteer":
      "Takes someone off the shift. The shift lead and Admins can remove anyone. You can remove yourself until two hours after the shift ends.",
    Review:
      "The shift lead and Admins rate how someone did and leave a note. Nobody sees or writes their own review.",
    "Edit this shift":
      "Admins and shift editors: change the day, times, notes, places or Census Shift Points (CSP), or cancel the shift.",
  },
  after:
    "Signing up and removing send an email with a calendar file, unless emails are turned off in App settings. Who may do what with other people is set on the Permissions page.",
});
