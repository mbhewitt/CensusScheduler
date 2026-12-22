import type { IAuthored } from "@/components/types";
// passcode
// ------------------------------------------------------------
export interface IReqPasscode {
  passcode: string;
}

// volunteers
// ------------------------------------------------------------
export interface IReqVolunteerAccount {
  email: string;
  emailBounced?: boolean;
  location: string;
  notes: string;
  playaName: string;
  worldName: string;
}
export interface IResVolunteerAccount {
  email: string;
  emailBouncedAt?: string | null;
  isCreated: boolean;
  isDiscordLinked?: boolean;
  location: string;
  notes: string;
  // #766: who last edited the admin note (admins only)
  notesWritten?: IAuthored | null;
  playaName: string;
  roleList: IResVolunteerRoleItem[];
  shiftboardId: number;
  worldName: string;
}
export interface IResVolunteerDefaultItem {
  playaName: string;
  roleList: IResVolunteerRoleItem[];
  shiftboardId: number;
  worldName: string;
}
export interface IResVolunteerRoleItem {
  id: number;
  name: string;
}

// volunteer shifts
// ------------------------------------------------------------
export interface IResVolunteerShiftCountItem {
  attendedCount: number;
  csp: number;
  absentCount: number;
  isNotes: boolean;
  playaName: string;
  remainingCount: number;
  shiftboardId: string;
  worldName: string;
}
export interface IResVolunteerShiftItem {
  department: {
    name: string;
  };
  shift: {
    canceled: boolean;
    // position is critical=1 — drives the #308 acknowledge-the-gap warning
    critical: boolean;
    // csp = sap_points for this signup; positionId = op_position_type id.
    // Used by the add dialog to total a volunteer's scheduled CSP and count
    // how many of a given position they hold (signup-rule warnings, #436/#429).
    csp: number;
    date: string;
    dateName: string;
    endTime: string;
    positionId: number;
    positionName: string;
    startTime: string;
    timeId: number;
    timePositionId: number;
  };
  volunteer: {
    isCheckedIn: boolean;
    notes: string;
    rating: null | number;
    written: IAuthored | null;
  };
}
