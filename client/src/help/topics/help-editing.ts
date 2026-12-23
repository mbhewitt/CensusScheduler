import type { IHelpTopic } from "../types";

export const HELP_EDITING_TOPICS: IHelpTopic[] = [
  {
    id: "content.help-text",
    title: "Change the help text",
    task: "Content tools",
    screens: ["/help-editing", "dialog:help-section"],
    who: "content-editor",
    blocks: [
      {
        id: "window",
        md: `
### From any **?**
1. Open the help and tap **Edit help**.
2. Find the version you want. Each one says who sees it. Tap **Edit** under it.
3. Tap **Save draft**. Readers still see the old words.
4. Tap **Review & publish**, then **Publish**. Tap **Done editing** to read the result.

Changing one version leaves the others as they were.
`,
      },
      {
        id: "page",
        md: `
### The Help text page
**Help text** in the menu lists every version of every topic. **Find a section** searches the list. **Needs a look** shows open drafts, dead links, and published words that a release has since changed underneath.

In a section, **The whole topic as a reader would get it** shows what one reader sees: tick what is true of that reader.
`,
      },
      {
        id: "compare",
        md: `
### When the built-in text has changed
Readers keep the published words, and the section is marked. Copy over anything new, publish, then tap **I have compared them**.

> A new release never overwrites published words. To go back to the built-in text, tap **History**, pick **Built-in text** and restore it.
`,
      },
    ],
    related: ["content.edit", "content.history"],
  },
];
