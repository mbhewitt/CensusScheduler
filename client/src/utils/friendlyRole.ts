// Friendlier labels for the internal gating-role names in the "Requires the …
// role" copy. Falls back to the raw role name (Chipper-approved auto-fallback).
const FRIENDLY_ROLE: Record<string, string> = {
  CensusLabCamp: "Census Lab camper",
  CounterCultureCamp: "Counter Culture camper",
  CensusTicket: "Census ticket holder",
};
export const friendlyRole = (role: string) => FRIENDLY_ROLE[role] ?? role;
