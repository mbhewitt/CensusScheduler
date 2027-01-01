import type { TMailingList } from "@/lib/mailingLists";

// volunteer info (VIP)
// ------------------------------------------------------------

// request
export interface IReqVolunteerInfoUpdate {
  arrivalDateId?: number | null;
  location?: string;
}
export interface IReqToggleOtherSap {
  hasOtherSap: boolean;
}
export interface IReqToggleProfileUpdated {
  updated: boolean;
}
export interface IReqToggleEmailUnsubscribed {
  unsubscribed: boolean;
}
export interface IReqToggleMailingList {
  list: TMailingList;
  wants: boolean;
}

// response
export interface IResVolunteerInfo {
  volunteer: {
    shiftboardId: number;
    playaName: string;
    worldName: string;
    email: string;
    location: string;
  };
  arrivalDate: {
    dateId: number;
    datename: string;
    date: string;
  } | null;
  // true when arrival was auto-set from the volunteer's first SAP-eligible
  // shift (rather than chosen by them) — drives a "we set this, adjust if
  // you're arriving earlier" warning header.
  arrivalAutoSet: boolean;
  sapStatus: {
    bypass: boolean;
    bypassReason: "sap_issued" | "staff" | "other_sap" | "post_opening" | null;
    sapFile: {
      sapId: number;
      filename: string;
      datename: string;
      date: string;
    } | null;
    // Date (YYYY-MM-DD) a SAP has been earned or assigned FOR — the assigned
    // SAP's date if one exists (admin override), else the auto date when
    // requirements are met, else null (earned-SAP box stays hidden).
    earnedSapDate: string | null;
    // datename for earnedSapDate (e.g. "PreTue"), shown alongside the date.
    earnedSapDatename: string | null;
    totalCsp: number;
    requiredCsp: number;
    cspFulfilled: boolean;
    requiredDays: {
      datenames: string[];
      label: string;
      fulfilled: boolean;
    }[];
  };
  roleThresholds: {
    role: string;
    requiredCsp: number;
    currentCsp: number;
    fulfilled: boolean;
  }[];
  trainings: {
    trainingId: number;
    trainingName: string;
    url: string;
    /** op_trainings.code — maps to the offline course bundle on-playa. */
    code: string;
    completed: boolean;
  }[];
  roles: string[];
  dates: {
    dateId: number;
    datename: string;
    date: string;
  }[];
  shifts: {
    datename: string;
    date: string;
    startTime: string;
    endTime: string;
    position: string;
    department: string;
    csp: number;
  }[];
  burnerProfileUpdated: boolean;
  welcomeComplete: boolean;
  behavioralStandardsSigned: boolean;
  emailUnsubscribed: boolean;
  // Google lists they ticked, and whether they're on the real list yet
  mailingLists: Partial<
    Record<TMailingList, { onList: boolean; wants: boolean }>
  >;
  // whether a passcode is set (never the passcode itself)
  hasPasscode: boolean;
}
