import type { IBlock, ILink } from "@/components/types/training";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

const linksHtml = (links?: ILink[]) =>
  links?.length
    ? `<p>${links.map((l) => `<a href="${esc(l.href)}">${esc(l.text || "Open")}</a>`).join(" · ")}</p>`
    : "";

// Starting HTML when a trainer first edits a Hive-exported training block
// list (#795 4e / #817). Once published, the page shows the edited HTML.
export const blocksToHtml = (blocks: IBlock[]) =>
  blocks
    .map((b) => {
      switch (b.type) {
        case "heading":
          return `<h${b.level <= 3 ? 3 : 4}>${esc(b.text)}</h${b.level <= 3 ? 3 : 4}>`;
        case "paragraph":
          return `<p>${esc(b.text)}</p>` + linksHtml(b.links);
        case "list": {
          const tag = b.ordered ? "ol" : "ul";
          // indent is 0 or 1: open a nested list under the parent item
          const items = b.items.map((item, i) => {
            const depth = b.indent?.[i] ?? 0;
            const next = b.indent?.[i + 1] ?? 0;
            const close =
              next > depth
                ? `<${tag}>`
                : `</li>` + `</${tag}></li>`.repeat(depth - next);
            return `<li><p>${esc(item)}</p>${close}`;
          });
          return `<${tag}>${items.join("")}</${tag}>` + linksHtml(b.links);
        }
        case "image": {
          const img = `<img src="${esc(b.src)}" alt="${esc(b.alt)}">`;
          return b.href ? `<p><a href="${esc(b.href)}">${img}</a></p>` : img;
        }
        case "audio":
          return `<p><a href="${esc(b.src)}">${esc(b.title)}</a></p>`;
        case "video":
          return (
            (b.poster ? `<img src="${esc(b.poster)}" alt="">` : "") +
            `<p><a href="${esc(b.url)}">Watch video: ${esc(b.title)}</a> (needs internet)</p>`
          );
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
