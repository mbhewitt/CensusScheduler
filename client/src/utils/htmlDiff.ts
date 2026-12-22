// Visual diff of two versions of editor HTML (#795, Mew 2026-11-29): the
// newer version's markup with removed words in <del> and added words in
// <ins>, so a reviewer sees the change in place.
// ponytail: word-level LCS. Removed markup (a deleted paragraph's <p>, an
// image) is dropped and its words show struck through in the neighbouring
// block, and a formatting-only change shows unmarked; past ~4M token pairs it just shows all-removed then all-added.
// a word keeps its trailing space, so a changed phrase is one mark
const TOKEN_RE = /<[^>]+>|[^<\s]+\s*|\s+/g;
const MAX_CELLS = 4_000_000;

export const htmlDiff = (before: string, after: string) => {
  const a = before.match(TOKEN_RE) ?? [];
  const b = after.match(TOKEN_RE) ?? [];
  // the common start and end don't need the table
  let pre = 0;
  while (pre < a.length && pre < b.length && a[pre] === b[pre]) pre++;
  let suf = 0;
  while (
    suf < a.length - pre &&
    suf < b.length - pre &&
    a[a.length - 1 - suf] === b[b.length - 1 - suf]
  ) {
    suf++;
  }
  const x = a.slice(pre, a.length - suf);
  const y = b.slice(pre, b.length - suf);
  const n = x.length;
  const m = y.length;
  const w = m + 1;
  const tooBig = (n + 1) * w > MAX_CELLS;
  // lcs[i * w + j] = longest common run of x[i..] and y[j..]
  const lcs = new Uint32Array(tooBig ? 0 : (n + 1) * w);
  if (!tooBig) {
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        lcs[i * w + j] =
          x[i] === y[j]
            ? lcs[(i + 1) * w + j + 1] + 1
            : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
      }
    }
  }

  const out = a.slice(0, pre);
  let open: "" | "del" | "ins" = "";
  const close = () => {
    if (open) out.push(`</${open}>`);
    open = "";
  };
  const mark = (kind: "del" | "ins", t: string) => {
    if (t.startsWith("<")) {
      // keep the new version's markup, drop the old one's
      if (kind === "ins") {
        close();
        out.push(t);
      }
      return;
    }
    if (open !== kind) {
      close();
      out.push(`<${kind}>`);
      open = kind;
    }
    out.push(t);
  };
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (!tooBig && i < n && j < m && x[i] === y[j]) {
      close();
      out.push(x[i]);
      i++;
      j++;
    } else if (
      i < n &&
      (j >= m || tooBig || lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])
    ) {
      mark("del", x[i++]);
    } else {
      mark("ins", y[j++]);
    }
  }
  close();
  return out.concat(b.slice(b.length - suf)).join("");
};
