import sanitizeHtml from "sanitize-html";

import { htmlToText, textToHtml } from "@/utils/richText";

// Editable app copy (#795 / #873), stored in op_content (SCD2).

export const SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,99}$/;
export const NOW_PT = "CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')";

// Who GET /api/content sends a published entry to, by slug prefix. A slug in no
// list needs a session, so a new prefix is never public by accident
// (tests/unit/content-readers.test.ts fails until it is listed).
const COPY_CLASSES = {
  editor: ["email.", "fact.contact.", "sheet."],
  help: ["help."], // by its topic: lib/helpReader.ts
  public: ["fact.survey.", "home.", "reminders.", "training."],
  signed_in: ["involved.", "photos."],
};
export type CopyReader = "anyone" | "editor" | "signed_in";
// the help registry's answer for a stored slug; undefined = it isn't in there
export type HelpReadable = (slug: string) => boolean | undefined;

export const copyClass = (slug: string) =>
  Object.entries(COPY_CLASSES).find(([, prefixes]) =>
    prefixes.some((p) => slug.startsWith(p))
  )?.[0] as keyof typeof COPY_CLASSES | undefined;

export const canReadCopy = (
  slug: string,
  reader: CopyReader,
  helpReadable: HelpReadable = () => undefined
) => {
  if (reader === "editor") return true;
  const kind = copyClass(slug);
  if (kind === "public") return true;
  if (kind === "editor") return false;
  const byTopic = kind === "help" ? helpReadable(slug) : undefined;
  return byTopic ?? reader === "signed_in";
};

// Only what the editor toolbar can produce. Everything else (scripts, event
// handlers, iframes, javascript: links) is stripped on save.
export const sanitizeContent = (html: string) =>
  sanitizeHtml(html, {
    allowedAttributes: {
      "*": ["style"],
      a: ["href", "rel", "target"],
      img: ["alt", "height", "src", "width"],
      mark: ["data-color", "style"],
      td: ["colspan", "colwidth", "rowspan", "style"],
      th: ["colspan", "colwidth", "rowspan", "style"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowedStyles: {
      "*": {
        "aspect-ratio": [/^[\d.\s/]+$/],
        "background-color": [/^[#a-z0-9(),.\s%]+$/i],
        color: [/^[#a-z0-9(),.\s%]+$/i],
        "font-size": [/^\d+(\.\d+)?(px|em|rem|pt|%)$/],
        "text-align": [/^(left|right|center|justify)$/],
        width: [/^\d+(\.\d+)?(px|%)$/],
      },
    },
    allowedTags: [
      "a",
      "b",
      "blockquote",
      "br",
      "code",
      "col",
      "colgroup",
      "em",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "hr",
      "i",
      "img",
      "li",
      "mark",
      "ol",
      "p",
      "pre",
      "s",
      "span",
      "strong",
      "sub",
      "sup",
      "table",
      "tbody",
      "td",
      "th",
      "thead",
      "tr",
      "u",
      "ul",
    ],
  });

// Shift type / position descriptions: legacy plain text (or a
// plain-text API caller) is converted, then everything is sanitized, so the
// column only ever holds editor-shaped HTML from here on.
// An emptied editor still sends "<p></p>": store "" so readers skip it.
export const toDescriptionHtml = (input: unknown) => {
  if (typeof input !== "string") return "";
  const html = sanitizeContent(textToHtml(input));
  return htmlToText(html) || /<(img|hr|table)\b/i.test(html) ? html : "";
};

// Who has a section open in the editor, for the "X is editing" notice.
// ponytail: in-process memory, fine for prod's single container; move to a
// table if the app ever runs more than one instance.
const STALE_MS = 60_000;
const editing = new Map<
  string,
  Map<number, { name: string; seen: number; since: number }>
>();

export const touchEditing = (
  slug: string,
  shiftboardId: number,
  name: string,
  isEditing: boolean
) => {
  const now = Date.now();
  const editors = editing.get(slug) ?? new Map();
  if (isEditing) {
    const prior = editors.get(shiftboardId);
    editors.set(shiftboardId, { name, seen: now, since: prior?.since ?? now });
  } else {
    editors.delete(shiftboardId);
  }
  editing.set(slug, editors);
  return [...editors.entries()]
    .filter(([id, e]) => id !== shiftboardId && now - e.seen < STALE_MS)
    .map(([, e]) => ({ name: e.name, since: new Date(e.since).toISOString() }));
};
