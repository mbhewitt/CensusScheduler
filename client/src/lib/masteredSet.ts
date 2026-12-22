// Progress for the short practice games: the ids the player has got right.
// A miss goes to the back of the line until it is answered right.
export interface Mastered {
  done: string[];
}

export const cleanMastered =
  (ids: string[]) =>
  (v: unknown): Mastered | null => {
    const done = (v as Partial<Mastered> | null)?.done;
    return Array.isArray(done)
      ? { done: ids.filter((id) => done.includes(id)) }
      : null;
  };

export const hasAll = (ids: string[]) => (s: Mastered) =>
  ids.every((id) => s.done.includes(id));

export const advance = (queue: string[], right: boolean) =>
  right ? queue.slice(1) : [...queue.slice(1), queue[0]];
