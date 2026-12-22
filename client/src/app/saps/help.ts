import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Setup Access Passes (SAPs)",
  purpose: "Upload the year's passes, assign them and deliver them.",
  who: "Admins.",
  how: {
    "Upload SAP batch PDF": "Loads the passes for the year.",
    "To-do":
      "What the person still has to do before a pass. Complete means nothing.",
    "SAP date and Assign": "Choose the day and give the person a pass.",
    Deliver: "Download the pass or email it. A delivered pass is locked.",
    Unlock:
      "Allows a new pass for a locked person. The old pass is burned and can never be given to anyone.",
    "Add off-book person": "For someone with no Census requirements.",
    "External SAP": "The person gets a pass from another group.",
    Notes: "Saved as you type.",
  },
});
