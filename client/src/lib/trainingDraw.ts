// A mixed quiz: questions taken in turn from each group (so topics are
// interleaved), shuffled by a seed so a reload shows the same set.
export const drawMixed = <T>(groups: T[][], n: number, seed: number): T[] => {
  let s = seed >>> 0 || 1;
  const rand = () =>
    (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const shuffle = <U>(list: U[]) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const queues = shuffle(groups.filter((g) => g.length).map(shuffle));
  const out: T[] = [];
  while (out.length < n && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next !== undefined && out.length < n) out.push(next);
    }
  }
  return out;
};
