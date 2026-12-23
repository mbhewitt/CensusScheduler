export interface IResPastShift {
  burnYear: number;
  canceled: boolean;
  checkedIn: boolean;
  csp: number;
  date: string;
  department: string;
  endTime: string;
  hours: number;
  position: string;
  shiftName: string;
  startTime: string;
}

export interface IResPastShiftList {
  name: string;
  shiftList: IResPastShift[];
}
