export interface IResMergeAccount {
  email: string;
  hasAccount: boolean;
  historyShifts: number;
  playaName: string;
  roles: string[];
  saps: number;
  shiftboardId: number;
  shifts: number;
  signsInWithOkta: boolean;
  worldName: string;
}

export interface IResMergeLists {
  merges: {
    createdAt: string;
    mergedBy: string;
    primaryId: number;
    primaryName: string;
    secondaryId: number;
  }[];
  // never merged automatically: shown for an admin to check
  suspects: {
    accounts: { playaName: string; shiftboardId: number; worldName: string }[];
    reason: "same email" | "same world name";
  }[];
}
