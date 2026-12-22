import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "QR Codes",
  purpose: "Makes QR codes for calendar events, links, WiFi and plain text.",
  who: "Admins.",
  how: {
    "New QR code": "Choose the type, fill in its fields and style it.",
    "Show on Home page": "Puts one code on the front page.",
    "Public downloadable QR":
      "The code offered for download without signing in.",
    Download: "Saves the picture as a PNG or SVG file.",
    "Copy public image link": "Copies a link to the picture.",
  },
});
