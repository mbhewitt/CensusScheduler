export interface IResStaffingShift {
  date: string;
  dateName: string;
  endTime: string;
  positions: { filled: number; name: string; slots: number }[];
  startTime: string;
  timeId: number;
  type: string;
}
