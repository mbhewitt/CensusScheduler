// #956: a Google Doc saved as a web page → course JSON. No database, no
// network; scripts/training-from-doc.ts reads and writes the files.
//
// The document's highest heading level makes sections and the next level
// makes pages in them. Deeper headings stay headings on the page. Quizzes and
// everything else a document can't say stay as they are in the course.
import { createHash } from "node:crypto";

import { htmlToDOM } from "html-react-parser";

import type {
  Course,
  IBlock,
  ILink,
  INode,
  IQuiz,
  ISection,
} from "@/components/types/training";

interface IElement {
  attribs: Record<string, string>;
  children: IElement[];
  data?: string;
  name?: string;
  type: string;
}

export interface IDocPage {
  anchor: string; // Google's id for the heading: survives a rename
  blocks: IBlock[];
  title: string;
}

export interface IDoc {
  intro: IBlock[];
  sections: (IDocPage & { lessons: IDocPage[] })[];
  title: string;
}

const clean = (s: string) =>
  s.replace(/[\u200b\ufeff]/g, "").replace(/\s+/g, " ").trim(); // \s has &nbsp;

const all = (nodes: IElement[], name: string): IElement[] =>
  nodes.flatMap((n) => [
    ...(n.name === name ? [n] : []),
    ...all(n.children ?? [], name),
  ]);

// editors' comments and footnotes are exported into the page: leave them out
const isNoteRef = (n: IElement) =>
  all([n], "a").some((a) => /^#(cmnt|ftnt)\d/.test(a.attribs.href ?? ""));
const isNote = (n: IElement) =>
  all([n], "a").some((a) => /^(cmnt|ftnt)\d+$/.test(a.attribs.id ?? ""));

const toLink = (text: string, raw: string): ILink | null => {
  // Docs wraps every link in a google.com redirect
  const href = /^https:\/\/www\.google\.com\/url\?/.test(raw)
    ? (new URL(raw).searchParams.get("q") ?? "")
    : raw;
  const kind = href.startsWith("mailto:")
    ? "email"
    : /^https?:\/\/hive\.burningman\.org\//.test(href)
      ? "hive"
      : /^https?:\/\//.test(href)
        ? "external"
        : null; // bookmarks in the document, and anything like javascript:
  return kind && { href, kind, text };
};

const inline = (nodes: IElement[]) => {
  let text = "";
  const links: ILink[] = [];
  const hrefs: string[] = [];
  const images: IBlock[] = [];
  const walk = (n: IElement) => {
    if (n.type === "text") text += n.data;
    else if (n.name === "br") text += " ";
    else if (n.name === "img") {
      images.push({
        alt: clean(n.attribs.alt || n.attribs.title || ""),
        src: n.attribs.src ?? "",
        type: "image",
      });
    } else if (n.name !== "sup" || !isNoteRef(n)) {
      const from = text.length;
      n.children?.forEach(walk);
      if (n.name !== "a" || !n.attribs.href) return;
      hrefs.push(n.attribs.href);
      const link = toLink(clean(text.slice(from)), n.attribs.href);
      if (link?.text && !links.some((l) => l.href === link.href))
        links.push(link);
    }
  };
  nodes.forEach(walk);
  return { hrefs, images, links, text: clean(text) };
};

// no block has an anchor, so that tells the two apart
type IItem = IBlock | { anchor: string; level: number; title: string };

export const parseDoc = (html: string): IDoc => {
  const items: IItem[] = [];
  let title = "";
  let listOrdered: boolean | null = null;
  const walk = (nodes: IElement[]) => {
    for (const n of nodes) {
      const name = n.name ?? "";
      if (n.type !== "tag" || name === "head") continue;
      const ordered = name === "ol" ? true : name === "ul" ? false : null;
      if (ordered !== null) {
        // ponytail: nested lists come out as one flat list
        const found = all(n.children, "li").map((li) => inline(li.children));
        const texts = found.map((f) => f.text).filter(Boolean);
        const last = items[items.length - 1];
        if (listOrdered === ordered && last && "type" in last && last.type === "list")
          last.items.push(...texts);
        else if (texts.length)
          items.push({ items: texts, ordered, type: "list" });
        items.push(...found.flatMap((f) => f.images));
        listOrdered = ordered;
        continue;
      }
      if (/^h[1-6]$/.test(name)) {
        const found = inline(n.children);
        if (found.text) {
          items.push({
            anchor: n.attribs.id ?? "",
            level: Number(name[1]),
            title: found.text,
          });
        }
        items.push(...found.images);
      } else if (name === "p") {
        const found = inline(n.children);
        if (/(^|\s)title(\s|$)/.test(n.attribs.class ?? "")) {
          title = found.text;
          continue;
        }
        // a table of contents line is a bookmark link and a page number
        if (found.hrefs.some((h) => h.startsWith("#h.")) && !found.links.length)
          continue;
        if (found.text) {
          items.push({
            ...(found.links.length ? { links: found.links } : {}),
            text: found.text,
            type: "paragraph",
          });
        }
        items.push(...found.images);
      } else if (name === "table") {
        const rows = all(n.children, "tr").map((tr) =>
          tr.children
            .filter((c) => c.name === "td" || c.name === "th")
            .map((c) => inline(c.children))
        );
        const texts = rows.map((r) => r.map((c) => c.text));
        // one cell is how a document draws a call-out box
        if (texts.length === 1 && texts[0].length === 1)
          items.push({ text: texts[0][0], type: "quote" });
        else if (texts.length) items.push({ rows: texts, type: "table" });
        items.push(...rows.flat().flatMap((c) => c.images));
      } else if (name !== "div" || !isNote(n)) {
        walk(n.children ?? []);
        continue;
      }
      listOrdered = null;
    }
  };
  walk(htmlToDOM(html) as unknown as IElement[]);

  const levels = items.flatMap((i) => ("anchor" in i ? [i.level] : []));
  const top = Math.min(...levels);
  const sub = Math.min(...levels.filter((l) => l > top));
  const doc: IDoc = { intro: [], sections: [], title };
  let page: IDocPage | null = null;
  for (const item of items) {
    if (!("anchor" in item)) {
      (page?.blocks ?? doc.intro).push(item);
    } else if (item.level === top || !doc.sections.length) {
      const { anchor, title } = item;
      const section = { anchor, blocks: [], lessons: [], title };
      doc.sections.push(section);
      page = section;
    } else if (item.level === sub) {
      page = { anchor: item.anchor, blocks: [], title: item.title };
      doc.sections[doc.sections.length - 1].lessons.push(page);
    } else {
      page?.blocks.push({
        level: Math.min(6, 2 + item.level - sub),
        text: item.title,
        type: "heading",
      });
    }
  }
  return doc;
};

// what a block says, for matching and for the diff
const lines = (b: IBlock): string[] => {
  switch (b.type) {
    case "heading":
      return [`# ${b.text}`];
    case "paragraph":
      return [b.text, ...(b.links ?? []).map((l) => `link: ${l.href}`)];
    case "list":
      return b.items.map((i) => `* ${i}`);
    case "image":
      return [`[picture ${b.src}]`];
    case "quote":
      return [`> ${b.text}`];
    case "table":
      return b.rows.map((r) => r.join(" | "));
    default:
      return [`[${(b as { type: string }).type}]`];
  }
};

const FROM_DOC = ["heading", "paragraph", "list", "image", "quote", "table"];

const mergeBlocks = (next: IBlock[], old: IBlock[]) => {
  const said = (b: IBlock) =>
    JSON.stringify([
      b.type,
      b.type === "paragraph" ? b.text : lines(b),
    ]);
  return [
    ...next.map((n) => {
      // unchanged text keeps the block as it is, with anything set in the app
      const same = old.find((o) => said(o) === said(n));
      if (!same) return n;
      if (same.type !== "paragraph" || n.type !== "paragraph" || !n.links)
        return same;
      // a bundled guide beats the document's link to the online copy
      return same.links?.some((l) => l.kind === "asset")
        ? same
        : { ...same, links: n.links };
    }),
    // PDFs, activities and the like: a document can't hold them
    ...old.filter((b) => !FROM_DOC.includes(b.type)),
  ];
};

const norm = (s: string) => clean(s).toLowerCase();
const slugify = (s: string) =>
  norm(s)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "page";

const lineDiff = (before: string[], after: string[]) => {
  const minus = (a: string[], b: string[]) => {
    const left = [...b];
    return a.filter((x) => {
      const i = left.indexOf(x);
      if (i < 0) return true;
      left.splice(i, 1);
      return false;
    });
  };
  return [
    ...minus(before, after).map((l) => `    - ${l}`),
    ...minus(after, before).map((l) => `    + ${l}`),
  ];
};

export const mergeCourse = (
  current: Course | null,
  doc: IDoc,
  slug: string,
  now = new Date().toISOString()
) => {
  const changes: string[] = [];
  const oldPages: INode[] = [
    ...(current?.sections ?? []).flatMap((s) => [s, ...s.lessons]),
    ...(current?.ungroupedLessons ?? []),
  ];
  // pages match by the heading they came from, then by title
  const docPages = doc.sections.flatMap((s) => [s, ...s.lessons]);
  const matched = new Map<IDocPage, INode>();
  const unused = new Set(oldPages);
  const match = (same: (old: INode, page: IDocPage) => boolean) => {
    for (const page of docPages) {
      if (matched.has(page)) continue;
      const old = [...unused].find((o) => same(o, page));
      if (!old) continue;
      unused.delete(old);
      matched.set(page, old);
    }
  };
  match((o, p) => Boolean(p.anchor) && o.docHeading === p.anchor);
  match((o, p) => norm(o.title) === norm(p.title));

  const ids = new Set([
    ...oldPages.map((p) => p.id),
    ...(current?.overview ? [current.overview.id] : []),
  ]);
  const newId = (key: string) => {
    let id =
      2e9 + parseInt(createHash("sha256").update(key).digest("hex").slice(0, 8), 16);
    while (ids.has(id)) id++;
    ids.add(id);
    return id;
  };

  let linked = 0; // pages that now remember their heading
  const build = (
    page: IDocPage,
    position: number,
    old: INode | undefined
  ): INode => {
    const {
      lessons: _lessons,
      quizzes: _quizzes,
      ...base
    } = (old ?? {
      attachments: [],
      audio: [],
      id: newId(`${slug}/${page.anchor || page.title}`),
      image: null,
      slug: slugify(page.title),
      updatedAt: now,
    }) as Partial<ISection>;
    const blocks = mergeBlocks(page.blocks, old?.blocks ?? []);
    const before = old?.blocks.flatMap(lines) ?? [];
    const after = blocks.flatMap(lines);
    const diff = lineDiff(before, after);
    const changed =
      !old ||
      old.title !== page.title ||
      JSON.stringify(old.blocks) !== JSON.stringify(blocks);
    if (!old) changes.push(`+ new page "${page.title}"`, ...diff);
    else if (changed) {
      changes.push(
        old.title === page.title
          ? `~ "${page.title}"${diff.length ? "" : ": same words, different order or layout"}`
          : `~ "${old.title}" renamed "${page.title}"`,
        ...diff
      );
    }
    if (old && page.anchor && old.docHeading !== page.anchor) linked++;
    return {
      ...base,
      blocks,
      ...(page.anchor ? { docHeading: page.anchor } : {}),
      position,
      title: page.title,
      updatedAt: changed ? now : old.updatedAt,
    } as INode;
  };

  const quizzes = new Map(
    (current?.sections ?? []).map((s) => [s.id, s.quizzes])
  );
  const overview = doc.intro.length
    ? build(
        {
          anchor: "",
          blocks: doc.intro,
          title: current?.overview?.title ?? "Overview",
        },
        0,
        current?.overview ?? undefined
      )
    : (current?.overview ?? null);
  const sections: ISection[] = doc.sections.map((s, i) => {
    const node = build(s, i + 1, matched.get(s));
    const own = quizzes.get(node.id) ?? [];
    quizzes.delete(node.id);
    return {
      ...node,
      lessons: s.lessons.map((l, j) => build(l, j + 1, matched.get(l))),
      quizzes: own,
    };
  });
  for (const old of unused) {
    changes.push(`- page "${old.title}" removed`, ...lineDiff(old.blocks.flatMap(lines), []));
  }
  // a quiz never goes with its page: it moves outside the sections
  const orphans: IQuiz[] = [...quizzes.values()].flat();
  for (const q of orphans) {
    changes.push(`! quiz "${q.title}" kept, now outside the sections`);
  }
  const kept = oldPages.filter((p) => !unused.has(p)).map((p) => p.id);
  const order = sections
    .flatMap((s) => [s, ...s.lessons])
    .map((p) => p.id)
    .filter((id) => kept.includes(id));
  if (order.join() !== kept.join()) changes.push("~ pages are in a new order");

  if (linked)
    changes.push(`~ ${linked} page(s) linked to their headings in the document`);

  const ungrouped = [...(current?.ungroupedQuizzes ?? []), ...orphans];
  const allQuizzes = [...sections.flatMap((s) => s.quizzes), ...ungrouped];
  const course: Course = {
    ...(current ?? {
      slug,
      sourceUrl: "",
      spaceId: 0,
      summary: "",
      title: doc.title || slug,
      titleFromHive: "",
      titleWasTruncatedInHive: false,
    }),
    counts: {
      lessons: sections.reduce((n, s) => n + s.lessons.length, 0),
      questions: allQuizzes.reduce((n, q) => n + q.questions.length, 0),
      quizzes: allQuizzes.length,
      sections: sections.length,
    },
    exportedAt: changes.length ? now : (current?.exportedAt ?? now),
    overview,
    sections,
    ...(current?.ungroupedLessons ? { ungroupedLessons: [] } : {}),
    ...(ungrouped.length ? { ungroupedQuizzes: ungrouped } : {}),
  };
  return { changes, course };
};
