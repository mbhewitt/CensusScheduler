import type { IBlock } from "@/components/types/training";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// Starting HTML when a trainer first edits a Hive-exported training block
// list (#795 4e / #817). Once published, the page shows the edited HTML.
export const blocksToHtml = (blocks: IBlock[]) =>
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
        case "document":
          return `<p><a href="${esc(b.href)}">${esc(b.title)}</a> (PDF, ${b.sizeKb} KB)</p>`;
        default:
          return "";
      }
    })
    .join("");
