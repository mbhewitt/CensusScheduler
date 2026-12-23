// The burn year a date belongs to, as SQL over a DATE expression: up to the
// Monday a week after Labor Day it is that calendar year's, later the next's.
const BURN_END = (d: string) =>
  `(DATE(CONCAT(YEAR(${d}), '-09-01')) + INTERVAL ((7 - WEEKDAY(DATE(CONCAT(YEAR(${d}), '-09-01')))) % 7 + 7) DAY)`;
export const BURN_YEAR = (d: string) =>
  `(YEAR(${d}) + (${d} > ${BURN_END(d)}))`;
