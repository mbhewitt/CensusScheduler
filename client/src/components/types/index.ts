// general
// ------------------------------------------------------------
export interface ISwitchValues {
  shift: {
    positionName: string;
    timePositionId: number;
  };
  volunteer: {
    isCheckedIn: boolean;
    playaName: string;
    shiftboardId: number;
    worldName: string;
  };
}
export interface IReqReviewValues {
  // what the writer saw: a review changed since then is added to, not replaced
  base?: { notes: string; rating: null | number };
  notes: string;
  rating: number;
  shiftboardId: number;
  timePositionId: number;
  updateType: string;
}
export interface IReqSwitchValues {
  isCheckedIn: boolean;
  shiftboardId: number;
  timePositionId: number;
  updateType: string;
}
export interface IVolunteerOption {
  label: string;
  shiftboardId: number;
}
export interface IVolunteerAccountFormValues {
  email?: string;
  location?: string;
  passcodeConfirm?: string;
  passcodeCreate?: string;
  playaName?: string;
  worldName?: string;
}
export type TCheckInTypes = "shiftFuture" | "shiftDuring" | "shiftPast";
export type TAccountActions =
  | "accountTypeAdmin"
  | "accountTypeAuthenticated"
  | "accountTypeUnauthenticated";

// #766: who last wrote a review or note, and when (Pacific)
export interface IAuthored {
  at: string;
  by: string;
}
