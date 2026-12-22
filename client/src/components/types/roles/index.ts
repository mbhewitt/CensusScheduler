// behavioral standards
// ------------------------------------------------------------
export interface IReqRoleBehavioralStandardsItem {
  isBehavioralStandardsSigned: boolean;
  shiftboardId: number;
}

// details
// ------------------------------------------------------------
export interface IReqRoleItem {
  displayName?: string;
  name: string;
  notes?: string;
}

// display
// ------------------------------------------------------------
export interface IReqRoleDisplayItem {
  checked: boolean;
}

// row table
// ------------------------------------------------------------
export interface IResRoleRowItem {
  discord: boolean;
  display: boolean;
  displayName: string; // "" = show the name (#500)
  id: number;
  name: string;
  notes?: string; // #472: only sent to admins
}

// volunteers
// ------------------------------------------------------------
export interface IReqRoleVolunteerItem {
  shiftboardId: number;
}
export interface IResRoleVolunteerItem {
  playaName: string;
  shiftboardId: number;
  worldName: string;
}
