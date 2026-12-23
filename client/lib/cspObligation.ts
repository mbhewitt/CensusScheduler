// #774: who owes Census Shift Points, and how many (Mew's decisions
// 2026-11-27). Only people who hold something that needs CSP owe any: a role
// with a threshold (ticket, camp) or a Census SAP. Staff are excused except for
// camping. A SAP already issued, or one from another group, excuses nothing.
// Nothing here blocks or penalises: it only warns and reports.
import { REQUIRED_CSP, ROLE_STAFF_ID } from "./sapStatus";

export const CAMP_ROLE_IDS = [2000008, 2000009];
// the volunteer info page only has role names
export const CAMP_ROLE_NAMES = ["CounterCultureCamp", "CensusLabCamp"];

export interface ObligationRole {
  points: number | null;
  role: string;
  roleId: number;
}

export interface CspObligation {
  required: number; // the largest threshold that applies, 0 = owes nothing
  why: string[];
}

export function cspObligation(
  roles: ObligationRole[],
  hasCensusSap: boolean
): CspObligation {
  const isStaff = roles.some((r) => r.roleId === ROLE_STAFF_ID);
  const owed = roles
    .filter((r) => r.points && (!isStaff || CAMP_ROLE_IDS.includes(r.roleId)))
    .map((r) => ({ name: r.role, points: r.points! }));
  if (hasCensusSap && !isStaff)
    owed.push({ name: "SAP", points: REQUIRED_CSP });
  return {
    required: Math.max(0, ...owed.map((o) => o.points)),
    why: owed.map((o) => `${o.name} ${o.points}`),
  };
}
