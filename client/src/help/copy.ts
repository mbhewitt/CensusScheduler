// The help as one editable markdown file, both ways: what a coordinator reads
// and marks up, and what writers send back. CLI: scripts/help-copy.ts.
//
//   ## Title  (`area.name`)
//   Task: Shifts
//   Who: signed-in                      (absent = everyone)
//   Opens from: /shifts, dialog:add-volunteer
//   Related: shifts.add                 (optional)
//
//   ### [block-id] who sees it: everyone
//   ### [other] who sees it: this part: signed-in & !pink-tablet

import { HELP_TAGS, tagsIn } from "./audience";
import type { IHelpTopic } from "./types";

const whoLine = (when?: string) => (when ? `this part: ${when}` : "everyone");

export const toCopy = (topics: IHelpTopic[]) =>
  topics
    .map((t, i) =>
      [
        t.task === topics[i - 1]?.task ? null : `# ${t.task}\n`,
        `## ${t.title}  (\`${t.id}\`)\n`,
        `Task: ${t.task}`,
        t.who ? `Who: ${t.who}` : null,
        `Opens from: ${t.screens.join(", ")}`,
        t.related?.length ? `Related: ${t.related.join(", ")}` : null,
        ...t.blocks.map(
          (b) =>
            `\n### [${b.id}] who sees it: ${whoLine(b.when)}\n\n${b.md.trim()}`
        ),
        "",
      ]
        .filter((line) => line !== null)
        .join("\n")
    )
    .join("\n");

const TOPIC = /^##\s+(.+?)\s+\(`([^`]+)`\)\s*$/;
const BLOCK = /^###\s+\[([^\]]+)\]\s*(.*)$/;
const META = /^(Task|Who|Opens from|Related):\s*(.*)$/;
// writers' own notes, never shown to a reader
const NOTES = /^(#{2,6}\s*|\*\*)?To check in a browser/i;

const bare = (s: string) => s.replace(/`/g, "").trim();
const list = (s: string) => s.split(",").map(bare).filter(Boolean);

// Everything wrong with the text is collected, not just the first thing.
export const fromCopy = (text: string, permissions: string[]) => {
  const topics: IHelpTopic[] = [];
  const problems: string[] = [];
  let heading = "";
  let topic: IHelpTopic | null = null;
  let lines: null | string[] = null;
  let inNotes = false;

  const endBlock = () => {
    const block = topic?.blocks.at(-1);
    if (block && lines) {
      block.md = lines
        .join("\n")
        .replace(/(\n\s*---\s*)+\s*$/, "")
        .trim();
    }
    lines = null;
    inNotes = false;
  };

  text.split(/\r?\n/).forEach((line, n) => {
    const at = `line ${n + 1}`;
    const opening = TOPIC.exec(line);
    if (opening) {
      endBlock();
      topic = {
        blocks: [],
        id: opening[2],
        screens: [],
        task: heading,
        title: opening[1],
      };
      topics.push(topic);
      return;
    }
    // any other top or second level heading ends the topic
    if (/^##?\s/.test(line)) {
      endBlock();
      topic = null;
      if (line.startsWith("# ")) heading = line.slice(2).trim();
      return;
    }
    if (!topic) return;
    const block = BLOCK.exec(line);
    if (block) {
      endBlock();
      const [, id, who] = block;
      const part = /this part:\s*(.+)$/.exec(who)?.[1];
      const whole = /topic:\s*([^;]+)/.exec(who)?.[1];
      if (whole && !topic.who) topic.who = bare(whole);
      topic.blocks.push({
        id,
        md: "",
        ...(part ? { when: bare(part) } : {}),
      });
      lines = [];
      return;
    }
    if (lines) {
      if (NOTES.test(line)) inNotes = true;
      if (inNotes) return;
      if (/^(\||####)/.test(line.trim()) || line.includes("`")) {
        problems.push(`${at}: help cannot show tables, #### or \`code\``);
      }
      lines.push(line);
      return;
    }
    const meta = META.exec(line.trim());
    if (meta) {
      const [, key, value] = meta;
      if (key === "Task") topic.task = value.trim();
      else if (key === "Who") {
        if (bare(value) && bare(value) !== "everyone") topic.who = bare(value);
      } else if (key === "Opens from") topic.screens = list(value);
      else topic.related = list(value);
    } else if (line.trim() && !/^(---|NEXT:)/.test(line.trim())) {
      problems.push(`${at}: text outside a block: ${line.trim().slice(0, 60)}`);
    }
  });
  endBlock();

  const seen = new Set<string>();
  for (const t of topics) {
    if (!/^[a-z0-9-]+\.[a-z0-9.-]+$/.test(t.id))
      problems.push(`${t.id}: id must be area.name in lower case`);
    if (seen.has(t.id)) problems.push(`${t.id}: id used twice`);
    seen.add(t.id);
    if (!t.task) problems.push(`${t.id}: no Task`);
    if (!t.screens.length) problems.push(`${t.id}: no Opens from`);
    if (!t.blocks.length) problems.push(`${t.id}: no parts`);
    const parts = new Set<string>();
    for (const expr of [t.who, ...t.blocks.map((b) => b.when)]) {
      for (const tag of expr ? tagsIn(expr) : []) {
        const known = tag.startsWith("perm:")
          ? permissions.includes(tag.slice(5))
          : (HELP_TAGS as readonly string[]).includes(tag);
        if (!known) problems.push(`${t.id}: unknown reader "${tag}"`);
      }
    }
    for (const b of t.blocks) {
      if (parts.has(b.id)) problems.push(`${t.id}: part [${b.id}] twice`);
      parts.add(b.id);
      if (!b.md) problems.push(`${t.id}: part [${b.id}] is empty`);
      if (`help.${t.id}.${b.id}`.length > 100)
        problems.push(`${t.id}: part [${b.id}] makes a name over 100 long`);
    }
  }
  return { problems, topics };
};
