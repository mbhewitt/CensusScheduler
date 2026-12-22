// Pure rules for editable help: stable section ids, the built-in HTML, internal
// links, and whether a published edit is behind the built-in text. No db or
// React imports, so it is unit-testable and safe in the browser.

export interface IHelpItem {
  name: string;
  text: string;
}

const esc = (t: string) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

// The op_content slug of one "?" section. Published edits hang off this, so it
// must not change for a section that already exists.
export const helpSectionSlug = (title: string, heading: string) =>
  `help.${slugify(title)}.${slugify(heading)}`;

// The built-in help text as HTML: the starting point for the editor (#795).
export const sectionHtml = ({
  heading,
  intro,
  items,
}: {
  heading: string;
  intro?: string;
  items: IHelpItem[];
}) =>
  `<h3>${esc(heading)}</h3>${intro ? `<p>${esc(intro)}</p>` : ""}${items
    .map(
      ({ name, text }) => `<p><strong>${esc(name)}</strong>: ${esc(text)}</p>`
    )
    .join("")}`;

// Links saved as "#page=<key>" keep working when a route is renamed: change the
// path here, never the key.
export const APP_ROUTES: Record<string, string> = {
  contact: "/contact",
  content_calendar: "/content-calendar",
  data_entry: "/data-entry",
  dates: "/dates",
  emails: "/emails",
  help: "/help",
  help_editing: "/help-editing",
  home: "/",
  passcode_reset: "/passcode-reset",
  permissions: "/permissions",
  photos: "/photos",
  printing: "/printing",
  publishing: "/publishing",
  public_home: "/home",
  reports: "/reports",
  results: "/results",
  settings: "/settings",
  shared_text: "/shared-text",
  shifts: "/shifts",
  training: "/training",
};

// what the editor's page picker stores for a path
export const pageHref = (path: string) => {
  const key = Object.keys(APP_ROUTES).find((k) => APP_ROUTES[k] === path);
  return key ? `#page=${key}` : path;
};

// the address a stored "#page=" link opens today; null = no such page any more
export const resolvePageHref = (href: string): null | string => {
  const key = href.slice("#page=".length);
  return Object.hasOwn(APP_ROUTES, key) ? APP_ROUTES[key] : null;
};

// "#page=<key>" is an app page, "/help#<topic>" a help section
const HREF_RE = /href="((?:#page=|\/help#)[^"]*)"/g;

const isBroken = (href: string, topics: ReadonlySet<string>) =>
  href.startsWith("#page=")
    ? resolvePageHref(href) === null
    : !topics.has(href.slice("/help#".length));

// internal links that no longer lead anywhere, for editors to fix
export const brokenLinks = (html: string, topics: ReadonlySet<string>) => [
  ...new Set(
    [...html.matchAll(HREF_RE)]
      .map((m) => m[1])
      .filter((href) => isBroken(href, topics))
  ),
];

// what readers get: a dead link becomes its plain words
export const unlinkBroken = (html: string, topics: ReadonlySet<string>) =>
  html.replace(
    /<a\b[^>]*?href="((?:#page=|\/help#)[^"]*)"[^>]*>([\s\S]*?)<\/a>/g,
    (whole, href: string, words: string) =>
      isBroken(href, topics) ? words : whole
  );

// builtin        nobody has published their own words: releases show through
// edited         published words, written against today's built-in text
// builtin_changed published words stay live, but a release changed the built-in
//                text under them: a person has to compare the two
// not_compared   published before the app kept track: compare once
export type HelpState =
  | "builtin"
  | "builtin_changed"
  | "edited"
  | "not_compared";

export const helpState = (
  builtin: string,
  published: null | undefined | { baseHtml: null | string }
): HelpState =>
  !published
    ? "builtin"
    : published.baseHtml === null
      ? "not_compared"
      : published.baseHtml === builtin
        ? "edited"
        : "builtin_changed";
