import { routeHelp } from "@/components/help/pageHelp";

export const help = routeHelp({
  audience: "admin",
  title: "Drafts",
  purpose:
    "Setup changes that are waiting to be published: shift types, positions, categories, shift times, roles, publishing windows and published forms.",
  who: "Admins, form editors and shift editors can see them.",
  how: {
    Publish: "Puts the change live, with any emails it causes.",
    Discard: "Deletes the waiting change.",
  },
  after: "Until a change is published, everyone sees the published version.",
});
