import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "lead",
  title: "Data entry",
  purpose: "Types the paper sampling forms into Census, without the mouse.",
  who: "Keying works only on a tablet or laptop set up for data entry.",
  how: {
    "Start an envelope":
      "Choose the site, shift date, shift and, at the Gate, the lane, then Start envelope.",
    Keys: "The number of the option (a, b and so on after 9), . for blank, - for the rest of the form blank, Backspace to go back, Enter for next and save.",
    "Unusual value": "Enter keeps it, Backspace fixes it.",
    "Blind re-key an envelope":
      "Types an envelope a second time, to check the first typing.",
    "End envelope": "Finishes the envelope.",
  },
});
