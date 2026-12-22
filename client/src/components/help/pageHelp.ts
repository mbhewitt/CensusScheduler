// #440 / #827: one shape for every page's help. It sits beside its page as
// app/<route>/help.ts, is listed in pages.ts, shows behind the "?" in the top
// bar and prints as one manual from /help. Plain copy, the on-screen label for
// every name, and never shift points as a reward. Each section is editable copy
// (slug help.<title>.<heading>), so titles must be unique.
import type { IHelpPage } from "@/components/help/helpContent";

export type HelpAudience = "volunteer" | "lead" | "admin";

export interface IRouteHelp extends IHelpPage {
  audience: HelpAudience;
  // the page already has its own "?" in its banner
  ownButton?: boolean;
}

export const routeHelp = ({
  after,
  audience,
  how,
  purpose,
  title,
  who,
}: {
  audience: HelpAudience;
  title: string;
  // what the page is for, and who can use it
  purpose: string;
  who: string;
  // on-screen label or task -> what it does / how to do it
  how: Record<string, string>;
  // what happens after you use it
  after?: string;
}): IRouteHelp => ({
  audience,
  sections: [
    {
      heading: "What this page is for",
      intro: purpose,
      items: [{ name: "Who can use it", text: who }],
    },
    {
      heading: "How to use it",
      items: Object.entries(how).map(([name, text]) => ({ name, text })),
    },
    ...(after
      ? [{ heading: "What happens next", intro: after, items: [] }]
      : []),
  ],
  title,
});
