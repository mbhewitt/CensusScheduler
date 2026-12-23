// In-app help (#440). The words live in help/topics/<area>.ts; see
// docs/help/README.md for the rules a topic has to follow.

// the group /help can print on its own
export const TABLET_TASK = "Tablet quick reference";

export interface IHelpBlock {
  // unique inside its topic. A version for one context is its own block with
  // its own id (who--self, steps--pink-tablet), so it can be edited alone.
  id: string;
  // audience expression (help/audience.ts); absent = everyone who sees the topic
  when?: string;
  // the built-in text, in the small markdown of help/markdown.ts
  md: string;
}

export interface IHelpTopic {
  // "<area>.<name>", stable: it is part of the stored-edit slug and of links.
  // Slug of a block = "help.<topic id>.<block id>".
  id: string;
  title: string;
  // the group it is listed under on /help
  task: string;
  // what opens it: a page route ("/shifts/[timeId]/volunteers") or
  // "dialog:<key>" for a dialog or pop-up"
  screens: string[];
  // who may read it at all; absent = anyone, signed in or not
  who?: string;
  blocks: IHelpBlock[];
  // ids of topics to offer at the bottom
  related?: string[];
}

// what GET /api/help sends
export interface IResHelpBlock {
  slug: string;
  // what to show: the published edit if there is one, else the built-in text
  html: string;
  // content editors only, for the Edit and History buttons
  builtInHtml?: string;
  // content editors only: which version this is, in words
  seenBy?: string;
}
export interface IResHelpTopic {
  id: string;
  title: string;
  task: string;
  blocks: IResHelpBlock[];
  related: { id: string; title: string }[];
}
export interface IResHelp {
  // the topic(s) for the screen asked about come first, in order
  topics: IResHelpTopic[];
  // set when the page shows somebody else's record and the reader may see it
  otherRecord: null | string;
}
