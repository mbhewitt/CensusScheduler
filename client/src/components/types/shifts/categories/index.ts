// details
// ------------------------------------------------------------
export interface IResShiftCategoryItem {
  department: {
    name: string;
  };
  description: string;
  id: number;
  name: string;
}
export interface IReqShiftCategoryItem {
  department: {
    name: string;
  };
  description: string;
  name: string;
}

// types
// ------------------------------------------------------------
export interface IResShiftCategoryTypeItem {
  id: number;
  name: string;
}
