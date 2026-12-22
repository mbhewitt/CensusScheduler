// details
// ------------------------------------------------------------
export interface IReqShiftPositionItem {
  critical: boolean;
  details: string;
  endTimeOffset: number;
  lead: boolean;
  name: string;
  prerequisite: {
    id: number;
  };
  role: {
    id: number;
  };
  // #848: hidden from whoever holds this role
  hiddenRole: {
    id: number;
  };
  startTimeOffset: number;
  // #807: given on sign-up or assignment
  grantRoleIds?: number[];
  // #807: trainee position signed up alongside this one; null = none
  enrollPositionId?: number | null;
  // #807: nobody signs up; only the system or an Admin adds people
  noSignup?: boolean;
}
export interface IResShiftPositionItem {
  critical: boolean;
  details: string;
  endTimeOffset: number;
  lead: boolean;
  name: string;
  prerequisite: {
    name: string;
  };
  role: {
    name: string;
  };
  hiddenRole: {
    name: string;
  };
  startTimeOffset: number;
  grantRoleIds: number[];
  enrollPositionId: number | null;
  noSignup: boolean;
}

// detaults
// ------------------------------------------------------------
export interface IResShiftPositionDefaults {
  enrollList: IResShiftPositionRowItem[];
  grantRoleList: IResShiftPositionRoleItem[];
  positionList: IResShiftPositionRowItem[];
  prerequisiteList: IResShiftPositionPrerequisiteItem[];
  roleList: IResShiftPositionRoleItem[];
}
export interface IResShiftPositionPrerequisiteItem {
  id: number;
  name: string;
}
export interface IResShiftPositionRoleItem {
  id: number;
  name: string;
}

// row table
// ------------------------------------------------------------
export interface IResShiftPositionRowItem {
  id: number;
  name: string;
}

// types
// ------------------------------------------------------------
export interface IResShiftPositionTypeItem {
  id: number;
  name: string;
}
