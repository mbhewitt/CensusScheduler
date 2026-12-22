import type { IAuthored } from "@/components/types";

export interface IResReviewItem {
  canReview: boolean;
  isCheckedIn: boolean;
  isPast: boolean; // started, or starts within 2 hours
  notes: string;
  playaName: string;
  positionName: string;
  rating: null | number;
  shiftboardId: number;
  shiftTimesId: number;
  startTime: string; // YYYY-MM-DD HH:mm, event time
  timePositionId: number;
  typeName: string;
  worldName: string;
  written: IAuthored | null;
}
export interface IResReviews {
  reviews: IResReviewItem[];
  typeName: string; // of the shift asked about; "" for the all-reviews page
}
