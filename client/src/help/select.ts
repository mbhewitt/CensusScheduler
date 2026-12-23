import { matches } from "./audience";
import type { IHelpTopic } from "./types";

// "/shifts/[timeId]/volunteers" matches "/shifts/12/volunteers"
export const screenMatches = (screen: string, path: string) => {
  const want = screen.split("/");
  const got = path.split("/");
  return (
    want.length === got.length &&
    want.every((part, i) => part.startsWith("[") || part === got[i])
  );
};

// the topics written for a page: an exact route beats a [pattern] one
export const topicsForPath = (all: IHelpTopic[], path: string) => {
  const exact = all.filter((t) => t.screens.includes(path));
  return exact.length
    ? exact
    : all.filter((t) => t.screens.some((s) => screenMatches(s, path)));
};

export interface IHelpQuestion {
  path?: string;
  dialog?: string;
  topic?: string;
}

// What this reader gets: the dialog's topics first (the task in progress),
// then the page's. With nothing asked: everything, every device's version.
export const selectTopics = (
  all: IHelpTopic[],
  facts: ReadonlySet<string>,
  { dialog, path, topic }: IHelpQuestion
): IHelpTopic[] => {
  const everything = !path && !dialog && !topic;
  const visible = (list: IHelpTopic[]) =>
    list
      .filter((t) => matches(t.who, facts, everything))
      .map((t) => ({
        ...t,
        blocks: t.blocks.filter((b) => matches(b.when, facts, everything)),
      }))
      .filter((t) => t.blocks.length);
  if (topic) return visible(all.filter((t) => t.id === topic));
  if (everything) return visible(all);
  const asked = [
    ...(dialog
      ? all.filter((t) => t.screens.includes(`dialog:${dialog}`))
      : []),
    ...(path ? topicsForPath(all, path) : []),
  ];
  const found = visible([...new Set(asked)]);
  // a page nobody wrote about still gets the way around
  return found.length
    ? found
    : visible(all.filter((t) => t.id === "general.getting-around"));
};
