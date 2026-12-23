// #746 #223: a review can reach the server long after it was written (saved on
// a tablet without signal), or after someone else saved one. "Append, never
// overwrite": `base` is what its writer saw; if the stored review has changed
// since, the stored one stays and the late one goes under it, named.
import { legendList } from "@/constants";

export interface IReviewText {
  notes: null | string;
  rating: null | number;
}

const same = (a: IReviewText, b: IReviewText) =>
  (a.notes ?? "") === (b.notes ?? "") && a.rating === b.rating;

export const mergeReview = (
  current: IReviewText,
  base: IReviewText | undefined,
  next: IReviewText,
  by: string
): IReviewText => {
  if (!base || same(current, base)) return next;
  const had = current.notes ?? "";
  const adds = (next.notes ?? "").trim();
  const isNewText =
    adds !== "" && adds !== (base.notes ?? "").trim() && !had.includes(adds);
  const isOtherRating =
    next.rating !== null &&
    current.rating !== null &&
    next.rating !== base.rating &&
    next.rating !== current.rating;
  let block = "";
  if (isNewText || isOtherRating) {
    const rated = isOtherRating
      ? ` (rating: ${legendList[5 - next.rating!]})`
      : "";
    block = `Also from ${by}${rated}${isNewText ? `:\n${adds}` : ""}`;
  }
  return {
    // a retried send finds its block already there
    notes:
      block && !had.includes(block)
        ? [had, block].filter(Boolean).join("\n\n")
        : current.notes,
    rating: current.rating ?? next.rating,
  };
};
