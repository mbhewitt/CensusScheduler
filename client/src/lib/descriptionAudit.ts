// #405: compare the app's shift descriptions with a pasted reference text.
// Sentence by sentence, because each field is only a part of the reference and
// in its own order: each sentence is matched to the closest reference sentence
// and htmlDiff marks the words that differ.
import { htmlDiff } from "@/utils/htmlDiff";
import { htmlToText, textToHtml } from "@/utils/richText";

export interface IAuditSentence {
  // same = word for word in the reference; changed = close to a reference
  // sentence, `html` shows the difference; missing = nothing like it there
  status: "same" | "changed" | "missing";
  text: string;
  html?: string;
}

// how alike two sentences must be to count as the same one reworded
const CLOSE = 0.5;

export const sentences = (value: string | null | undefined) =>
  htmlToText(textToHtml(value ?? ""))
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) =>
      line
        .replace(/^[-•*#>]+\s*/, "")
        .replace(/\*\*/g, "")
        .trim()
    )
    .filter((line) => /[a-z0-9]/i.test(line));

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/’/g, "'")
    .match(/[a-z0-9']+/g) ?? [];

// share of words the two have in common (Dice), 0..1
const alike = (a: string, b: string) => {
  const x = new Set(words(a));
  const y = new Set(words(b));
  const both = [...x].filter((w) => y.has(w)).length;
  return x.size + y.size ? (2 * both) / (x.size + y.size) : 0;
};

const closest = (text: string, list: string[]) =>
  list.reduce(
    (best, item) => {
      const score = alike(text, item);
      return score > best.score ? { item, score } : best;
    },
    { item: "", score: 0 }
  );

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export const auditField = (
  value: string | null | undefined,
  reference: string
): IAuditSentence[] => {
  const referenceList = sentences(reference);
  return sentences(value).map((text) => {
    const { item, score } = closest(text, referenceList);
    if (words(item).join(" ") === words(text).join(" "))
      return { status: "same", text };
    if (score < CLOSE) return { status: "missing", text };
    return {
      html: htmlDiff(escape(item), escape(text)),
      status: "changed",
      text,
    };
  });
};

// reference sentences that no field says, even reworded
export const uncovered = (
  values: (string | null | undefined)[],
  reference: string
) => {
  const appList = values.flatMap(sentences);
  return sentences(reference).filter(
    (text) => closest(text, appList).score < CLOSE
  );
};

// the same text pasted into two fields: most of the shorter one's words are
// also in the longer one (#405 overlap scan)
export const isRepeated = (
  a: string | null | undefined,
  b: string | null | undefined
) => {
  const [short, long] = [sentences(a), sentences(b)]
    .map((list) => new Set(words(list.join(" "))))
    .sort((x, y) => x.size - y.size);
  if (!short.size) return false;
  return [...short].filter((w) => long.has(w)).length / short.size >= 0.8;
};
