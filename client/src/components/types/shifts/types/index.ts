// defaults
// ------------------------------------------------------------
export interface IResShiftTypeDefaults {
  categoryList: IResShiftTypeCategoryItem[];
  positionList: IResShiftTypePositionItem[];
  roleList: IResShiftTypeCategoryItem[];
  typeList: IResShiftTypeRowItem[];
}
export interface IResShiftTypeCategoryItem {
  id: number;
  name: string;
}
export interface IResShiftTypeItem {
  id: number;
  name: string;
}

// row table
// ------------------------------------------------------------
export interface IResShiftTypeRowItem {
  category: { name: string };
  id: number;
  name: string;
}

// shift types
// ------------------------------------------------------------
export interface IResShiftTypeCurrent {
  information: IResShiftTypeInformation;
  positionList: IResShiftTypePositionItem[];
  timeList: IResShiftTypeTimeItem[];
  // #1057: when it last changed; the edit sends it back as basedOn
  version: string;
}
export interface IResShiftTypeInformation {
  category: { name: string };
  details: string;
  // #848: hidden from whoever holds this role
  hiddenRole: { name: string };
  isCheckInDefault: boolean;
  isCore: boolean;
  isOffPlaya: boolean;
  name: string;
}
export interface IResShiftTypePositionItem {
  critical: boolean;
  details: string;
  endTimeOffset: string;
  lead: boolean;
  name: string;
  positionId: number; // "id" is already taken by useFieldArray
  prerequisite: string;
  role: string;
  startTimeOffset: string;
  slotsTotal?: string;
  wapPoints?: string;
}
export interface IResShiftTypeTimeItem {
  canceled: boolean;
  date: string;
  endTime: string;
  instance: string;
  meal: string;
  notes: string;
  positionList: {
    alias: string;
    name: string;
    positionId: number;
    sapPoints: number;
    slots: number;
    timePositionId: number;
  }[];
  startTime: string;
  timeId: number; // "id" is already taken by useFieldArray
}
export interface IReqShiftTypeItem {
  information: IReqShiftTypeInformation;
  timeList: IReqShiftTypeTimeItem[];
}
export interface IReqShiftTypeInformation {
  category: {
    id: number;
  };
  details: string;
  hiddenRole: { id: number | null };
  isCheckInDefault: boolean;
  isCore: boolean;
  isOffPlaya: boolean;
  name: string;
}
export interface IReqShiftTypeTimePositionItem {
  alias: string;
  name: string;
  positionId: number; // "id" is already taken by useFieldArray
  sapPoints: number;
  slots: number;
  timePositionId: number;
}
export interface IReqShiftTypeTimeItem {
  canceled: boolean;
  endTime: string;
  instance: string;
  meal: string;
  notes: string;
  positionList: IReqShiftTypeTimePositionItem[];
  startTime: string;
  timeId: number; // "id" is already taken by useFieldArray
}

// positions
// ------------------------------------------------------------
export interface IResShiftTypeTimePositionItem {
  id: number;
  name: string;
}

// times
// ------------------------------------------------------------
export interface IResShiftTypePositionTimeItem {
  id: number;
  name: string;
}
