import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Provision a tablet",
  purpose: "Makes a single-use code that sets up a Census Lab tablet.",
  who: "Admins.",
  how: {
    "Tablet number": "The label on the tablet, such as C-07.",
    "Data entry laptop": "Tick for a laptop used to type in survey forms.",
    "Generate code": "Makes the code.",
    "The QR code": "Scan it with the tablet's camera before it expires.",
  },
});
