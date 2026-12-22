import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "volunteer",
  title: "Contact",
  purpose: "Sends a message to Census.",
  who: "Anyone, signed in or not.",
  how: {
    "Name and Email":
      "So we can answer you. They are filled in when you are signed in.",
    To: "Who the message is for. Pick App Help/Feedback for problems with this app.",
    Message: "What you want to say.",
    "Send message": "Sends it.",
  },
  after: "Your message is emailed to the people for that subject.",
});
