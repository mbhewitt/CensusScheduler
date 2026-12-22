// #702: how many units of one resource are out at once. No db imports, so it's
// unit-testable.

export interface Booking {
  end: string; // "YYYY-MM-DD HH:mm"
  quantity: number;
  start: string;
}

// The most units in use at any moment of [start, end). Back-to-back shifts
// don't overlap. A time we don't have overlaps nothing.
export const peakUse = (
  { end, start }: Pick<Booking, "end" | "start">,
  bookings: Booking[]
): number => {
  const during = bookings.filter((b) => b.start < end && start < b.end);
  // use only rises where a booking begins
  const moments = [
    start,
    ...during.map((b) => b.start).filter((s) => s > start),
  ];
  return Math.max(
    0,
    ...moments.map((t) =>
      during
        .filter((b) => b.start <= t && t < b.end)
        .reduce((total, b) => total + b.quantity, 0)
    )
  );
};
