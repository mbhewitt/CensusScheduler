import type { IAuthored } from "@/components/types";

export interface IResNote {
  date: string; // the shift it was written on, YYYY-MM-DD
  id: number;
  kind: string;
  note: string;
  shiftboardId: null | number; // about this person; null: about the shift
  shiftTimesId: number;
  startTime: string; // YYYY-MM-DD HH:mm:ss, event time
  typeName: string;
  written: IAuthored | null;
}
export interface IResShiftNotes {
  canReviewAll: boolean; // may open the all-shifts list
  canWrite: boolean;
  notes: IResNote[];
}
