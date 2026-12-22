// "Put these in order" for the practice games. Steps with the same rank can
// go in either order (the source doesn't say which comes first).
export interface OrderStep {
  id: string;
  label: string;
  rank: number;
  why?: string; // shown once the step is in place
}

export const isNext = (steps: OrderStep[], placed: string[], id: string) => {
  const left = steps.filter((s) => !placed.includes(s.id));
  const rank = Math.min(...left.map((s) => s.rank));
  return left.some((s) => s.id === id && s.rank === rank);
};
