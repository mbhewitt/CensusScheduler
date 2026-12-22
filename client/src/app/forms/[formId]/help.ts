import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Fill in a form",
  purpose: "A yearly form, such as the volunteer interest survey.",
  who: "Anyone signed in, while the form is open. Form editors can read a draft, but not save it.",
  how: {
    Questions:
      "Answer what applies to you. Some questions appear only after an earlier answer.",
    "Keep this order":
      "For a ranking question: move choices up and down, or keep the order shown.",
    Save: "Saves your answers. You can change them until the form closes.",
  },
});
