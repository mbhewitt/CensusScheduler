// Every piece of help an editor can change, one entry per version: its
// op_content slug, who sees it, and the built-in text. The only file that knows
// where help text is defined; the editor, the review page and the public content
// API all read this list.
import {
  helpChecklistPage,
  helpProfile,
  helpSettings,
} from "@/components/help/helpContent";
import { helpSectionSlug, sectionHtml } from "@/lib/help.logic";

export interface IHelpEntry {
  builtin: string;
  seenBy: string;
  slug: string;
  title: string; // "page: section"
  topic: string; // what a "/help#<topic>" link names
}

export const helpEntries = (): IHelpEntry[] =>
  [helpChecklistPage, helpProfile, helpSettings].flatMap((page) =>
    page.sections.map((section) => {
      const slug = helpSectionSlug(page.title, section.heading);
      return {
        builtin: sectionHtml(section),
        seenBy: "Everyone who can open this help window",
        slug,
        title: `${page.title}: ${section.heading}`,
        topic: slug.slice("help.".length),
      };
    })
  );

export const helpEntry = (slug: string) =>
  helpEntries().find((e) => e.slug === slug);
export const helpTopics = () => new Set(helpEntries().map((e) => e.topic));
