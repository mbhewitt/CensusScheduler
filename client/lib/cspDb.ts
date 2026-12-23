import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";

import { cspObligation, ObligationRole } from "./cspObligation";
import { getCurrentBurnYear } from "./sapDb";
import { ROLE_STAFF_ID } from "./sapStatus";

export interface CspStanding {
  earned: number; // checked in, or the shift was canceled
  email: string;
  name: string;
  noShow: number; // shift over, not checked in
  required: number;
  shiftboardId: number;
  signed: number; // current sign-ups, canceled shifts included
  why: string[];
  withdrawn: number; // signed up, then removed
  worldName: string;
}

// Everyone who owes CSP (#774), or just `onlyId`. A canceled shift's points
// still count toward what they owe, and it is never a no-show (Mew 11/27, #741).
export async function getCspStandings(
  db: Pool,
  onlyId?: number
): Promise<CspStanding[]> {
  const only = (column: string) => (onlyId ? ` AND ${column} = ?` : "");
  const params = onlyId ? [onlyId] : [];

  const [roleRows] = await db.query<RowDataPacket[]>(
    `SELECT vr.shiftboard_id, r.role, r.role_id, r.census_shift_points
     FROM op_volunteer_roles vr
     JOIN op_roles r ON r.role_id = vr.role_id AND r.delete_role = false
     WHERE vr.remove_role = false
       AND (r.census_shift_points IS NOT NULL OR r.role_id = ?)
       ${only("vr.shiftboard_id")}`,
    [ROLE_STAFF_ID, ...params]
  );
  const [sapRows] = await db.query<RowDataPacket[]>(
    `SELECT shiftboard_id FROM op_saps
     WHERE burn_year = ? AND status IN ('assigned', 'received')
       AND shiftboard_id IS NOT NULL ${only("shiftboard_id")}`,
    [await getCurrentBurnYear(), ...params]
  );
  const roles = new Map<number, ObligationRole[]>();
  for (const r of roleRows) {
    const list = roles.get(r.shiftboard_id) ?? [];
    list.push({
      points: r.census_shift_points,
      role: r.role,
      roleId: r.role_id,
    });
    roles.set(r.shiftboard_id, list);
  }
  const saps = new Set<number>(sapRows.map((r) => r.shiftboard_id));
  const owed = new Map(
    [...new Set([...roles.keys(), ...saps])]
      .map(
        (id) => [id, cspObligation(roles.get(id) ?? [], saps.has(id))] as const
      )
      .filter(([, o]) => o.required > 0)
  );
  if (!owed.size) return [];
  const ids = [...owed.keys()];

  const points = "COALESCE(stp.sap_points, 0)";
  const [cspRows] = await db.query<RowDataPacket[]>(
    `SELECT vs.shiftboard_id,
       SUM(IF(vs.remove_shift, 0, ${points})) AS signed,
       SUM(IF(NOT vs.remove_shift AND (vs.checked_in OR st.canceled),
         ${points}, 0)) AS earned,
       SUM(IF(NOT vs.remove_shift AND NOT vs.checked_in AND NOT st.canceled
         AND st.end_time < CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'),
         ${points}, 0)) AS no_show,
       SUM(IF(vs.remove_shift AND NOT st.canceled, ${points}, 0)) AS withdrawn
     FROM op_volunteer_shifts vs
     JOIN op_shift_time_position stp
       ON stp.time_position_id = vs.time_position_id
       AND stp.remove_time_position = false
     JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
       AND st.remove_shift_time = false
     WHERE vs.shiftboard_id IN (?)
     GROUP BY vs.shiftboard_id`,
    [ids]
  );
  const csp = new Map(cspRows.map((r) => [r.shiftboard_id, r]));
  const [people] = await db.query<RowDataPacket[]>(
    `SELECT shiftboard_id, playa_name, world_name, email FROM op_volunteers
     WHERE delete_volunteer = false AND shiftboard_id IN (?)
     ORDER BY playa_name, world_name`,
    [ids]
  );
  return people.map((v) => {
    const sum = csp.get(v.shiftboard_id);
    return {
      ...owed.get(v.shiftboard_id)!,
      earned: Number(sum?.earned ?? 0),
      email: v.email ?? "",
      name: v.playa_name || v.world_name || `#${v.shiftboard_id}`,
      noShow: Number(sum?.no_show ?? 0),
      shiftboardId: v.shiftboard_id,
      signed: Number(sum?.signed ?? 0),
      withdrawn: Number(sum?.withdrawn ?? 0),
      worldName: v.world_name ?? "",
    };
  });
}

// The check at assignment time: a sentence for the person doing the assigning,
// or null. The assignment itself has already gone through, so a failure here
// must not turn it into an error.
export async function cspShortWarning(db: Pool, shiftboardId: number) {
  try {
    const [s] = await getCspStandings(db, shiftboardId);
    return s && s.signed < s.required
      ? `${s.name} has signed up for ${s.signed} of the ${s.required} CSP they owe (${s.why.join(", ")}). The assignment was made anyway.`
      : null;
  } catch (error) {
    console.error("CSP check after assignment failed", error);
    return null;
  }
}
