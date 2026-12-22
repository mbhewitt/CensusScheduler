import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Emails",
  purpose: "The subject and body of every email the app sends.",
  who: "Anyone signed in can read them. Admins and content editors change them.",
  how: {
    "Subject and Body":
      "Edit the text, save a draft, then publish. Words in {{double braces}} are filled in for each reader.",
    History: "Shows earlier versions.",
  },
  after: "The next email sent uses the published text.",
});
