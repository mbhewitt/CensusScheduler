// Descriptions (shift_details / position_details / category description) were
// plain text with a mini-markup (FormattedText: "- " bullets, **bold**, "---"
// dividers). The rich editor (#795 a2) saves HTML; old rows stay plain text
// until someone edits them, so readers handle both.

// Editor output always starts with a block tag.
export const isHtml = (s: string | null | undefined) =>
  /^\s*<(p|h[1-6]|ul|ol|table|blockquote|hr|pre|div)\b/i.test(s ?? "");

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const inline = (s: string) =>
  escapeHtml(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

// Same rules as FormattedText, so a legacy description opens in the editor
// looking the way volunteers already see it.
export const textToHtml = (text: string): string => {
  if (isHtml(text)) return text;
  const out: string[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) out.push(`<ul>${bullets.join("")}</ul>`);
    bullets = [];
  };
  for (const raw of (text ?? "").replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    const bullet = line.match(/^[-•]\s+(.*)$/);
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flush();
      out.push("<hr>");
    } else if (bullet) {
      bullets.push(`<li><p>${inline(bullet[1])}</p></li>`);
    } else {
      flush();
      if (line) out.push(`<p>${inline(line)}</p>`);
    }
  }
  flush();
  return out.join("");
};

// For plain-text readers (emails, the Dust feed). ponytail: regex, not a full
// HTML parser; the editor only emits simple block + inline tags.
export const htmlToText = (html: string): string =>
  html
    .replace(/<\/p>\s*<\/li>/gi, "</li>") // editor wraps list items in <p>
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "- ")
    .replace(/<\/\s*(p|div|li|h[1-6]|ul|ol|tr)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
