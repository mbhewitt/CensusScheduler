export interface IResExemptions {
  requirements: { key: string; label: string }[];
  exemptions: {
    active: boolean; // false: their Exempt role was removed
    label: string;
    playaName: string;
    reason: string;
    requirement: string;
    shiftboardId: number;
    worldName: string;
  }[];
}
