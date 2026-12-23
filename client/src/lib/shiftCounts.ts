// Does a canceled shift count? Mew 2026-11-27 (#741, #839):
//   - its Census Shift Points (CSP) still count toward SAP, ticket and camping
//     requirements and the Census score: never filter a CSP sum with this;
//   - the shift itself never counts as a shift (attended, absent, remaining,
//     lifetime totals and per-type counts).
// `alias` is an op_shift_times or op_shift_history row in the query.
export const countsAsShift = (alias: string) => `NOT ${alias}.canceled`;
