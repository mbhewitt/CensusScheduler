export interface IResResource {
  id: number;
  name: string;
  notes: string;
  quantity: number;
  type: string;
}

export interface IResResourceWithShifts extends IResResource {
  shifts: {
    date: string;
    dateName: string;
    endTime: string;
    inUse: number; // most out at once during this shift, this one included
    quantity: number;
    shiftName: string;
    startTime: string;
    timeId: number;
  }[];
}

export interface IResShiftResources {
  assigned: (IResResource & { inUse: number; taken: number })[];
  // only for those who can assign
  catalogue: IResResource[] | null;
}
