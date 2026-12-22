// #873 phase c (Mew 2026-11-28: "a rules list or self-hosted LanguageTool,
// low priority"): grammar + Burning Man style rules run when an editor saves.
// Spelling stays with the browser's own red underline. Client-safe, no deps.
// ponytail: a short rules list, checked per section (a section = a "page"
// for first-use acronyms); add rules here as the style guide asks.

export interface ICopyIssue {
  // stable per issue text, so Ignore survives re-checks
  id: string;
  kind: "grammar" | "style";
  match: string;
  message: string;
  // replacement for `match`; none = fix by hand
  suggestion?: string;
}

// acronyms the app already spells out somewhere; first use on a page must
// carry the long form
const ACRONYMS: Record<string, string> = {
  BRC: "Black Rock City",
  CSP: "Census Shift Points",
  SAP: "Setup Access Pass",
};

export const checkCopy = (text: string): ICopyIssue[] => {
  const issues: ICopyIssue[] = [];
  const add = (issue: Omit<ICopyIssue, "id">) =>
    issues.push({ ...issue, id: `${issue.message}|${issue.match}` });

  for (const m of text.matchAll(/\b(\w+)\s+\1\b/gi)) {
    add({
      kind: "grammar",
      match: m[0],
      message: `Repeated word "${m[1]}"`,
      suggestion: m[1],
    });
  }
  for (const m of text.matchAll(/ {2,}/g)) {
    add({
      kind: "grammar",
      match: m[0],
      message: "Extra spaces",
      suggestion: " ",
    });
  }
  for (const m of text.matchAll(/(\w+) +([,.;:!?])(?!\w)/g)) {
    add({
      kind: "grammar",
      match: m[0],
      message: "Space before punctuation",
      suggestion: `${m[1]}${m[2]}`,
    });
  }
  for (const m of text.matchAll(/(^|[\s(])i(?=[\s.,!?'’])/g)) {
    add({
      kind: "grammar",
      match: `${m[1]}i`,
      message: 'Capitalize "I"',
      suggestion: `${m[1]}I`,
    });
  }
  // BM style: the event is "the Burn"
  for (const m of text.matchAll(
    /\b(the|this|last|next|my|your|our|first|every) burn\b/gi
  )) {
    if (m[0].endsWith("Burn")) continue;
    add({
      kind: "style",
      match: m[0],
      message: 'Capitalize "Burn" (the event)',
      suggestion: `${m[1]} Burn`,
    });
  }
  // BM style: spell acronyms out on first use on each page
  for (const [short, long] of Object.entries(ACRONYMS)) {
    const first = text.search(new RegExp(`\\b${short}s?\\b`));
    if (first < 0 || text.slice(0, first).includes(long)) continue;
    if (
      text.slice(first).startsWith(`${short}`) &&
      text.includes(`${long} (${short})`)
    )
      continue;
    add({
      kind: "style",
      match: short,
      message: `Spell out "${short}" on first use: ${long} (${short})`,
      suggestion: `${long} (${short})`,
    });
  }
  return issues;
};
