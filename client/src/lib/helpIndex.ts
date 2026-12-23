// Every piece of help an editor can change, one entry per version: its
// op_content slug, who sees it, and the built-in text. Server only (it reads
// the whole registry).
import { helpHtml, slugOf } from "@/help/markdown";
import { TOPICS } from "@/help/topics";
import { seenByWords } from "@/lib/help.logic";

export interface IHelpEntry {
  builtin: string;
  seenBy: string;
  slug: string;
  title: string; // "topic: version"
  topic: string; // what a "/help#<topic>" link names
  topicTitle: string;
  when?: string;
  who?: string;
}

export const helpEntries = (): IHelpEntry[] =>
  TOPICS.flatMap(({ blocks, id, title, who }) =>
    blocks.map((block) => ({
      builtin: helpHtml(block.md),
      seenBy: seenByWords(who, block.when),
      slug: slugOf(id, block.id),
      title: `${title}: ${block.id}`,
      topic: id,
      topicTitle: title,
      when: block.when,
      who,
    }))
  );

export const helpEntry = (slug: string) =>
  helpEntries().find((e) => e.slug === slug);
export const helpTopics = () => new Set(TOPICS.map((t) => t.id));
