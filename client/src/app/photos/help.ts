import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Photos",
  purpose: "Census photos shared by volunteers.",
  who: "Anyone signed in, off playa.",
  how: {
    "Add photos":
      "Upload your own. They stay private until a curator approves them.",
    "Credit, Year and Tags":
      "Who took the photo, which Burn it is from, and words to find it by.",
    "Edit picture": "Crop or rotate. Back to the original undoes it.",
    "Removal requested":
      "Once a photo is approved, you can ask for it to be removed and say why. A curator decides.",
  },
  after: "Approved photos can be seen by signed-in volunteers.",
});
