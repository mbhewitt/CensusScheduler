import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "lead",
  title: "Lead shifts",
  purpose:
    "Collects which lead and driver shifts people can take, then assigns them.",
  who: "People asked to lead or drive answer. Admins and form editors make the schedule.",
  how: {
    "My answers":
      "Mark every shift Preferred, Only if needed or Can't do. Answers save as you go; change them until the shifts are scheduled.",
    Schedule:
      "Schedulers: see the answers and past shifts, and draft who does what. Overlaps are shown but not blocked.",
    Publish: "Adds everyone drafted to their shifts.",
  },
  after: "Publishing sends each person one email.",
});
