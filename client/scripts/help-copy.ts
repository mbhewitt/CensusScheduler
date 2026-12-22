// Help text as one markdown file, and back (#440). Run from client/:
//   npx tsx scripts/help-copy.ts export <out.md> [area...]
//   npx tsx scripts/help-copy.ts import <in.md> [area]
// Import writes src/help/topics/<area>.ts. Without an area, each topic goes
// back to the file that has its id now (a coordinator's edits).
import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { fromCopy, toCopy } from "../src/help/copy";
import { linksIn } from "../src/help/markdown";
import { TOPICS } from "../src/help/topics";
import type { IHelpTopic } from "../src/help/types";
import { PERMISSIONS } from "../src/lib/permissions.logic";

const AREAS = [
  "general",
  "account",
  "home",
  "shifts",
  "training",
  "forms",
  "public",
  "people",
  "setup",
];
const file = (area: string) => `src/help/topics/${area}.ts`;
const constant = (area: string) =>
  `${area === "shifts" ? "SHIFT" : area.toUpperCase()}_TOPICS`;

const topicsOf = async (area: string): Promise<IHelpTopic[]> =>
  existsSync(file(area))
    ? (await import(`../src/help/topics/${area}`))[constant(area)]
    : [];

const quote = (md: string) =>
  md.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");

const source = (area: string, topics: IHelpTopic[]) =>
  `// Written by scripts/help-copy.ts; editing by hand is fine too.
import type { IHelpTopic } from "../types";

export const ${constant(area)}: IHelpTopic[] = [
${topics
  .map(({ blocks, ...t }) => {
    const head = Object.entries(t)
      .map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`)
      .join("\n");
    const parts = blocks
      .map(
        (b) => `      {
        id: ${JSON.stringify(b.id)},${
          b.when ? `\n        when: ${JSON.stringify(b.when)},` : ""
        }
        md: \`
${quote(b.md)}
\`,
      },`
      )
      .join("\n");
    return `  {\n${head}\n    blocks: [\n${parts}\n    ],\n  },`;
  })
  .join("\n")}
];
`;

const main = async () => {
  const [mode, path, ...areas] = process.argv.slice(2);
  if (mode === "export" && path) {
    const chosen = areas.length
      ? (await Promise.all(areas.map(topicsOf))).flat()
      : TOPICS;
    writeFileSync(
      path,
      `<!-- Help text for approval. Change any words; keep the headings, the
"Task / Who / Opens from / Related" lines and the [part] markers.
Who sees it: signed-in, admin, on-playa, pink-tablet, phone, perm:... and so
on; "!" means not, "&" and, "|" or. -->\n\n${toCopy(chosen)}`
    );
    console.log(`${chosen.length} topics -> ${path}`);
    return;
  }
  if (mode !== "import" || !path) {
    throw new Error("usage: help-copy.ts export|import <file.md> [area]");
  }

  const checklist: { label?: string; screen: string }[] = JSON.parse(
    readFileSync("../docs/help/inventory.json", "utf8")
  );
  // writers name a window by its label ("window: Create date"); help knows it
  // by the key on its "?"
  const labels = checklist
    .filter((r) => r.label)
    .sort((a, b) => b.label!.length - a.label!.length);
  // only on the "Opens from:" lines: the words may also appear in the help
  const text = readFileSync(path, "utf8").replace(/^Opens from:.*$/gm, (line) =>
    labels.reduce((l, r) => l.split(r.label!).join(r.screen), line)
  );
  const { problems, topics } = fromCopy(text, Object.keys(PERMISSIONS));
  const area = areas[0];
  if (area && !AREAS.includes(area)) problems.push(`unknown area ${area}`);

  // which file each topic goes to, and what that file holds afterwards
  const now = new Map<string, IHelpTopic[]>();
  for (const a of AREAS) now.set(a, await topicsOf(a));
  const homeOf = new Map(
    AREAS.flatMap((a) => (now.get(a) ?? []).map((t) => [t.id, a] as const))
  );
  const next = new Map<string, IHelpTopic[]>();
  for (const t of topics) {
    const to = area ?? homeOf.get(t.id);
    if (!to) {
      problems.push(`${t.id}: new topic, say which area it belongs to`);
      continue;
    }
    if (area && homeOf.has(t.id) && homeOf.get(t.id) !== area) {
      problems.push(`${t.id}: already in ${homeOf.get(t.id)}.ts`);
    }
    if (!next.has(to)) next.set(to, [...(now.get(to) ?? [])]);
    const list = next.get(to) as IHelpTopic[];
    const i = list.findIndex((old) => old.id === t.id);
    if (i < 0) list.push(t);
    else list[i] = t;
  }

  const ids = new Set([...TOPICS, ...topics].map((t) => t.id));
  for (const t of topics) {
    for (const href of t.blocks.flatMap((b) => linksIn(b.md))) {
      if (href.startsWith("help:") && !ids.has(href.slice(5)))
        problems.push(`${t.id}: link to missing topic ${href.slice(5)}`);
    }
    for (const id of t.related ?? []) {
      if (!ids.has(id))
        problems.push(`${t.id}: Related names missing topic ${id}`);
    }
  }
  // screens have to be rows of the checklist, or dialog keys to be wired
  const rows = new Set(checklist.map((r) => r.screen));
  for (const t of topics) {
    for (const s of t.screens) {
      if (!rows.has(s) && !/^dialog:[a-z0-9-]+$/.test(s))
        problems.push(`${t.id}: "${s}" is not a row of the checklist`);
    }
  }

  if (problems.length) {
    console.error(problems.join("\n"));
    throw new Error(`${problems.length} problems, nothing written`);
  }
  for (const [to, list] of next) writeFileSync(file(to), source(to, list));
  console.log(
    `${topics.length} topics -> ${[...next.keys()].map(file).join(", ")}`
  );
};

main().catch((e) => {
  console.error((e as Error).message);
  process.exitCode = 1;
});
