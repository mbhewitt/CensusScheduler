import type { IBlock } from "@/components/types/training";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// A "what would you do?" block. In edited page text it is a plain two-column
// table (so the rich text editor keeps it): the situation, one row per choice
// with "Best:" on one of them, then why. ContentHtml turns it back.
export interface IScenario {
  choices: { best?: boolean; outcome: string; text: string }[];
  situation: string;
  why: string;
}

const TITLE = "What would you do?";
const BEST = /^best:\s*/i;

// null = not a (complete) scenario: it stays an ordinary table
export const scenarioFromRows = (rows: string[][]): IScenario | null => {
  const [first, ...rest] = rows.map((r) => r.map((c) => c.trim()));
  const last = rest.pop();
  if (first?.[0]?.toLowerCase() !== TITLE.toLowerCase()) return null;
  if (last?.[0]?.toLowerCase() !== "why" || !first[1] || !last[1]) return null;
  const choices = rest.map(([text = "", outcome = ""]) => ({
    ...(BEST.test(text) && { best: true }),
    outcome,
    text: text.replace(BEST, ""),
  }));
  const ok =
    choices.length >= 2 &&
    choices.length <= 4 &&
    choices.filter((c) => c.best).length === 1 &&
    choices.every((c) => c.text && c.outcome);
  return ok ? { choices, situation: first[1], why: last[1] } : null;
};

export const SCENARIO_TEMPLATE: IScenario = {
  choices: [
    { best: true, outcome: "What happens if they do this", text: "The best choice" },
    { outcome: "What happens if they do this", text: "Another choice" },
  ],
  situation: "Describe the situation here",
  why: "Why the best choice is best",
};

// Starting HTML when a trainer first edits a Hive-exported training block
// list (#795 4e / #817). Once published, the page shows the edited HTML.
export const blocksToHtml = (blocks: IBlock[]): string =>
  blocks
    .map((b) => {
      switch (b.type) {
        case "heading":
          return `<h${b.level <= 3 ? 3 : 4}>${esc(b.text)}</h${b.level <= 3 ? 3 : 4}>`;
        case "paragraph":
          return (
            `<p>${esc(b.text)}</p>` +
            (b.links?.length
              ? `<p>${b.links.map((l) => `<a href="${esc(l.href)}">${esc(l.text || "Open")}</a>`).join(" · ")}</p>`
              : "")
          );
        case "list": {
          const tag = b.ordered ? "ol" : "ul";
          return `<${tag}>${b.items.map((i) => `<li><p>${esc(i)}</p></li>`).join("")}</${tag}>`;
        }
        case "image":
          return `<img src="${esc(b.src)}" alt="${esc(b.alt)}">`;
        case "quote":
          return `<blockquote><p>${esc(b.text)}</p></blockquote>`;
        case "table":
          return `<table><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td><p>${esc(c)}</p></td>`).join("")}</tr>`).join("")}</tbody></table>`;
        case "scenario":
          return blocksToHtml([
            {
              rows: [
                [TITLE, b.situation],
                ...b.choices.map((c) => [
                  `${c.best ? "Best: " : ""}${c.text}`,
                  c.outcome,
                ]),
                ["Why", b.why],
              ],
              type: "table",
            },
          ]);
        case "document":
          return `<p><a href="${esc(b.href)}">${esc(b.title)}</a> (PDF, ${b.sizeKb} KB)</p>`;
        default:
          return "";
      }
    })
    .join("");
