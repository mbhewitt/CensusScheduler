import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";

import { getCurrentBurnYear } from "./sapDb";
import { CheckRule, CheckShift, signupProblems } from "./signupChecks";

export interface ISignupProblem {
  detail: string;
  email: string;
  name: string;
  note: string;
  reviewed: boolean;
  rule: CheckRule;
  shiftboardId: number;
  worldName: string;
}

// Everyone's tripped rules (#439 / #616), or just `onlyId`'s.
export async function getSignupProblems(
  db: Pool,
  onlyId?: number
): Promise<ISignupProblem[]> {
  const only = (column: string) => (onlyId ? ` AND ${column} = ?` : "");
  const params = onlyId ? [onlyId] : [];
  const burnYear = await getCurrentBurnYear();

  const [people] = await db.query<RowDataPacket[]>(
    `SELECT v.shiftboard_id, v.playa_name, v.world_name, v.email,
       DATE_FORMAT(d.date, '%Y-%m-%d') AS arrival_date
     FROM op_volunteers v
     LEFT JOIN op_dates d ON d.date_id = v.arrival_date_id
     WHERE v.delete_volunteer = false ${only("v.shiftboard_id")}
     ORDER BY v.playa_name, v.world_name`,
    params
  );
  const [shiftRows] = await db.query<RowDataPacket[]>(
    `SELECT vs.shiftboard_id, st.start_time, st.end_time,
       DATE_FORMAT(COALESCE(d.date, st.start_time), '%Y-%m-%d') AS date,
       (NOT COALESCE(sn.off_playa, false)
         AND COALESCE(d.datename, '') <> 'Training') AS on_playa,
       COALESCE(stp.sap_points, 0) AS points, stp.position_type_id,
       COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position,
       pt.max_per_volunteer, pt.min_scheduled_csp,
       IF(r.role_id IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM op_volunteer_roles vr
         WHERE vr.role_id = r.role_id AND vr.shiftboard_id = vs.shiftboard_id
           AND vr.remove_role = false), r.role, NULL) AS missing_role
     FROM op_volunteer_shifts vs
     JOIN op_shift_time_position stp
       ON stp.time_position_id = vs.time_position_id
       AND stp.remove_time_position = false
     JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
       AND st.remove_shift_time = false AND st.canceled = false
     JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
     JOIN op_position_type pt ON pt.position_type_id = stp.position_type_id
     LEFT JOIN op_roles r ON r.role_id = pt.role_id
     LEFT JOIN op_dates d ON d.date_id = st.start_date_id
     WHERE vs.remove_shift = false ${only("vs.shiftboard_id")}`,
    params
  );
  const [sapRows] = await db.query<RowDataPacket[]>(
    `SELECT shiftboard_id, DATE_FORMAT(sap_date, '%Y-%m-%d') AS sap_date
     FROM op_saps
     WHERE burn_year = ? AND status IN ('assigned', 'received')
       AND shiftboard_id IS NOT NULL ${only("shiftboard_id")}`,
    [burnYear, ...params]
  );
  const [reviewRows] = await db.query<RowDataPacket[]>(
    `SELECT shiftboard_id, rule, detail, note, reviewed FROM op_check_reviews
     WHERE true ${only("shiftboard_id")}`,
    params
  );
  const [duplicates] = await db.query<RowDataPacket[]>(
    `SELECT LOWER(email) AS email, COUNT(*) AS accounts FROM op_volunteers
     WHERE delete_volunteer = false AND email <> ''
     GROUP BY LOWER(email) HAVING accounts > 1`
  );
  const accounts = new Map(duplicates.map((r) => [r.email, r.accounts]));

  const shifts = new Map<number, CheckShift[]>();
  for (const r of shiftRows) {
    const list = shifts.get(r.shiftboard_id) ?? [];
    list.push({
      date: r.date,
      end: String(r.end_time),
      max: r.max_per_volunteer,
      minCsp: r.min_scheduled_csp,
      missingRole: r.missing_role,
      onPlaya: Boolean(r.on_playa),
      points: Number(r.points),
      position: r.position,
      positionTypeId: r.position_type_id,
      start: String(r.start_time),
    });
    shifts.set(r.shiftboard_id, list);
  }
  const saps = new Map(sapRows.map((r) => [r.shiftboard_id, r.sap_date]));

  return people.flatMap((v) => {
    const found = signupProblems({
      arrivalDate: v.arrival_date,
      sapDate: saps.get(v.shiftboard_id) ?? null,
      shifts: shifts.get(v.shiftboard_id) ?? [],
    });
    const count = accounts.get(String(v.email ?? "").toLowerCase());
    // only for people who signed up or hold a SAP: the rest have nothing to clash
    if (count && (shifts.has(v.shiftboard_id) || saps.has(v.shiftboard_id)))
      found.push({
        detail: `${count} accounts share this email`,
        rule: "duplicate-account",
      });
    return found.map((f) => {
      const review = reviewRows.find(
        (r) => r.shiftboard_id === v.shiftboard_id && r.rule === f.rule
      );
      const reviewed = Boolean(review?.reviewed) && review!.detail === f.detail;
      return {
        ...f,
        email: v.email ?? "",
        name: v.playa_name || v.world_name || `#${v.shiftboard_id}`,
        note: reviewed ? review!.note : "",
        reviewed,
        shiftboardId: v.shiftboard_id,
        worldName: v.world_name ?? "",
      };
    });
  });
}
