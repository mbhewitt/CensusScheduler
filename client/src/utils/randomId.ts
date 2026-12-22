// #951: with prod and the on-playa box both writable, prod mints odd ids and
// the box even ones (NODE_ID_PARITY), so a split never mints the same id twice.
// AUTO_INCREMENT columns get the same rule from the database settings. Unset =
// one server, any id.

// a random id in (floor, floor + span]; floor and span must be even
export const randomId = (floor: number, span: number) => {
  const parity = process.env.NODE_ID_PARITY;
  if (!parity) return floor + 1 + Math.floor(Math.random() * span);
  // a typo must not quietly mint the other server's ids
  if (parity !== "odd" && parity !== "even") {
    throw new Error(`NODE_ID_PARITY must be odd or even, not "${parity}"`);
  }
  const step = Math.floor(Math.random() * (span / 2));
  return floor + 2 * step + (parity === "odd" ? 1 : 2);
};
