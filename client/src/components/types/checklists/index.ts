export interface IResChecklistItem {
  at: null | string; // when it was ticked, Pacific
  by: null | string;
  text: string;
  ticked: boolean;
}
export interface IResChecklist {
  key: string;
  label: string;
  sections: { items: IResChecklistItem[]; title: string }[];
}
export interface IResShiftChecklist {
  lists: IResChecklist[];
  // the last earlier shift of this type whose lead ticked anything
  previous: null | {
    lists: { done: number; label: string; missed: string[]; total: number }[];
    startTime: string; // YYYY-MM-DD HH:mm:ss, event time
  };
}
