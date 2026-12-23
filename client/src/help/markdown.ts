// The little markdown help is written in, turned into the same HTML the
// content editor produces (so an editor opens exactly what readers see):
//   ### heading        1. numbered step     - bullet     > warning
//   **bold**           [label](/screen)     [label](help:topic.id)
// A blank line ends a paragraph or list.

const esc = (t: string) =>
  t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const helpHref = (topicId: string) => `/help#${topicId}`;

// where a published edit of one block is stored (op_content.slug)
export const slugOf = (topicId: string, blockId: string) =>
  `help.${topicId}.${blockId}`;

const inline = (t: string) =>
  esc(t)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href: string) => {
      const to = href.startsWith("help:") ? helpHref(href.slice(5)) : href;
      return `<a href="${to}">${label}</a>`;
    });

export const helpHtml = (md: string): string =>
  md
    .trim()
    .split(/\n\s*\n/)
    .map((chunk) => {
      const lines = chunk.split("\n").map((l) => l.trim());
      const out: string[] = [];
      let tag = "";
      const close = () => {
        if (tag) out.push(`</${tag}>`);
        tag = "";
      };
      const open = (next: string) => {
        if (tag === next) return false;
        close();
        out.push(`<${next}>`);
        tag = next;
        return true;
      };
      for (const line of lines) {
        const item = /^(\d+\.|-) (.*)$/.exec(line);
        if (item) {
          open(item[1] === "-" ? "ul" : "ol");
          out.push(`<li>${inline(item[2])}</li>`);
        } else if (line.startsWith("### ")) {
          close();
          out.push(`<h3>${inline(line.slice(4))}</h3>`);
        } else if (line.startsWith("> ")) {
          if (!open("blockquote")) out.push("<br />");
          out.push(inline(line.slice(2)));
        } else {
          if (!open("p")) out.push(" ");
          out.push(inline(line));
        }
      }
      close();
      return out.join("");
    })
    .join("");

// the links a block's text points at, as written (for the link check)
export const linksIn = (md: string) =>
  [...md.matchAll(/\[[^\]]+\]\(([^)\s]+)\)/g)].map((m) => m[1]);
