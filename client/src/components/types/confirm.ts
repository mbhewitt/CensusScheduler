// Types for /api/training/confirmation/[code]. See specs/training-
// confirmation-endpoint.md.

export interface IResTrainingShiftItem {
  dateName: string;
  department: string;
  endTime: string;
  position: string;
  positionId: number;
  shiftName: string;
  shiftTimesId: number;
  startTime: string;
}

export interface IResTrainingConfirmation {
  training: {
    name: string;
    roleId: number;
    roleName: string;
    url: string;
  };
  volunteer: {
    playaName: string;
  };
  alreadyConfirmed: boolean;
  availableShifts: IResTrainingShiftItem[];
  course: null | string; // the in-app course slug, if there is one
  pagesLeft: string[]; // #954: page and quiz titles still to finish
}

export interface IReqTrainingConfirm {
  shiftboardId: number;
}
