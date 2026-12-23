// Pure rules for editable help: who sees a version (in words), internal links,
// and whether a published edit is behind the built-in text. No db or React
// imports, so it is unit-testable and safe in the browser.

// the audience tags of help/audience.ts, as a person would say them
const TAG_WORDS: Record<string, string> = {
  admin: "an admin",
  "content-editor": "a content editor",
  "form-editor": "a form editor",
  "form-results": "able to see form results",
  lead: "a shift lead",
  "lead-round": "part of the lead round",
  okta: "where Burner Profile sign-in is set up",
  "on-playa": "on playa",
  phone: "on a phone",
  "pink-tablet": "on a pink tablet",
  "read-only": "on a read-only copy",
  "record:other": "looking at someone else's record",
  "shift:add-others": "allowed to add other people to a shift",
  "shift:canceled": "looking at a cancelled shift",
  "shift:cancel": "allowed to cancel a shift",
  "shift:check-in": "allowed to check people in",
  "shift:during": "looking at a shift under way",
  "shift:future": "looking at a shift that has not started",
  "shift:past": "looking at a finished shift",
  "shift:remove-others": "allowed to take other people off a shift",
  "shift:review": "allowed to review a shift",
  "signed-in": "signed in",
};

export const tagWords = (tag: string) =>
  tag.startsWith("perm:")
    ? `holding the permission ${tag.slice("perm:".length)}`
    : (TAG_WORDS[tag] ?? tag);

const phrase = (expr: string) =>
  expr
    .split("|")
    .map((all) =>
      all
        .split("&")
        .map((t) => t.trim())
        .map((t) =>
          t.startsWith("!") ? `not ${tagWords(t.slice(1))}` : tagWords(t)
        )
        .join(" and ")
    )
    .join(", or ");

// topic "who" plus block "when"
export const seenByWords = (who?: string, when?: string) => {
  const parts = [who, when].flatMap((e) => (e ? [phrase(e)] : []));
  return parts.length
    ? `Only a reader who matches: ${parts.join("; and also ")}`
    : "Everyone, signed in or not";
};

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
