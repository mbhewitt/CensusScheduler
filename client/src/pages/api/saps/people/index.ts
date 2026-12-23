import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { ROLE_BEHAVIORAL_STANDARDS_ID } from "@/constants";
import { exemptSql } from "@/lib/exemptions";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";
import { autoTargetDay, pickAutoSap } from "lib/sap";
import { getCurrentBurnYear } from "lib/sapDb";
import {
  buildRequiredDays,
  evaluateSapEligibility,
  isPreOpenShift,
  ROLE_OTHER_SAP_ID,
  ROLE_STAFF_ID,
} from "lib/sapStatus";

interface Assignment {
  sapId: number;
  sapDate: string;
  ticketId: string | null;
  status: "assigned" | "received";
  receivedVia: "download" | "email" | null;
}

// GET /api/saps/people — everyone manageable on the SAP page: active
// op_volunteers plus off-book entries. For each: requirements summary, Staff
// flag, the Auto-picked SAP date, their first-shift date, and current
// assignment. Built from set-based queries (not per-person) to avoid hammering
// the connection pool. Sorted by first-shift date asc (earliest arrivals first).
const sapsPeople = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }

  const burnYear = await getCurrentBurnYear();
  if (burnYear === null) {
    return res
      .status(200)
      .json({ statusCode: 200, burnYear: null, availableDates: [], people: [] });
  }

  const [
    [volRows],
    [offbookRows],
    [staffRows],
    [otherSapRows],
    [bsRows],
    [trainingRows],
    [totalCspRows],
    [dayCspRows],
    [firstShiftRows],
    [availRows],
    [assignRows],
    [dateRows],
  ] = await Promise.all([
    pool.query<RowDataPacket[]>(
      `SELECT v.shiftboard_id, v.playa_name, v.world_name, v.email,
              v.sap_date_override, v.sap_notes, d.datename AS arrival_datename
         FROM op_volunteers v
         LEFT JOIN op_dates d ON v.arrival_date_id = d.date_id
        WHERE v.delete_volunteer = false`,
    ),
    pool.query<RowDataPacket[]>(
      `SELECT email, name, linked_shiftboard_id, sap_date_override, notes
         FROM op_sap_offbook`,
    ),
    pool.query<RowDataPacket[]>(
      `SELECT shiftboard_id FROM op_volunteer_roles
        WHERE role_id = ? AND remove_role = false`,
      [ROLE_STAFF_ID],
    ),
    pool.query<RowDataPacket[]>(
      `SELECT shiftboard_id FROM op_volunteer_roles
        WHERE role_id = ? AND remove_role = false`,
      [ROLE_OTHER_SAP_ID],
    ),
    pool.query<RowDataPacket[]>(
      `SELECT shiftboard_id FROM op_volunteer_roles
        WHERE role_id = ? AND remove_role = false`,
      [ROLE_BEHAVIORAL_STANDARDS_ID],
    ),
    // Trainings required by each volunteer's signed-up positions, with
    // completion = volunteer holds the training's role (same rule as the
    // volunteer info endpoint).
    pool.query<RowDataPacket[]>(
      `SELECT DISTINCT vs.shiftboard_id, t.training_name,
              (vr.shiftboard_id IS NOT NULL) AS completed
         FROM op_volunteer_shifts vs
         JOIN op_shift_time_position stp ON vs.time_position_id = stp.time_position_id
         JOIN op_position_trainings pt ON stp.position_type_id = pt.position_type_id
         JOIN op_trainings t ON pt.training_id = t.training_id
         LEFT JOIN op_volunteer_roles vr
                ON vr.shiftboard_id = vs.shiftboard_id
               AND vr.role_id = t.role_id
               AND vr.remove_role = false
        WHERE vs.remove_shift = false AND stp.remove_time_position = false
          AND pt.delete_position_training = false AND t.delete_training = false
          AND NOT ${exemptSql("vs.shiftboard_id", "CONCAT('course:', t.training_id)")}`,
    ),
    pool.query<RowDataPacket[]>(
      `SELECT vs.shiftboard_id, COALESCE(SUM(stp.sap_points), 0) AS total_csp
         FROM op_volunteer_shifts vs
         JOIN op_shift_time_position stp ON vs.time_position_id = stp.time_position_id
        WHERE vs.remove_shift = false AND stp.remove_time_position = false
        GROUP BY vs.shiftboard_id`,
    ),
    pool.query<RowDataPacket[]>(
      `SELECT vs.shiftboard_id, d.datename, COALESCE(SUM(stp.sap_points), 0) AS day_csp
         FROM op_volunteer_shifts vs
         JOIN op_shift_time_position stp ON vs.time_position_id = stp.time_position_id
         JOIN op_shift_times st ON stp.shift_times_id = st.shift_times_id
         JOIN op_dates d ON st.start_date_id = d.date_id
        WHERE vs.remove_shift = false AND stp.remove_time_position = false
          AND st.remove_shift_time = false
        GROUP BY vs.shiftboard_id, d.datename`,
    ),
    pool.query<RowDataPacket[]>(
      `SELECT vs.shiftboard_id, MIN(d.\`date\`) AS first_date
         FROM op_volunteer_shifts vs
         JOIN op_shift_time_position stp ON vs.time_position_id = stp.time_position_id
         JOIN op_shift_times st ON stp.shift_times_id = st.shift_times_id
         JOIN op_dates d ON st.start_date_id = d.date_id
        WHERE vs.remove_shift = false AND stp.remove_time_position = false
          AND st.remove_shift_time = false
          AND COALESCE(stp.sap_points, 0) > 0
        GROUP BY vs.shiftboard_id`,
    ),
    pool.query<RowDataPacket[]>(
      `SELECT sap_date, COUNT(*) AS cnt
         FROM op_saps
        WHERE burn_year = ? AND status = 'available'
        GROUP BY sap_date
        ORDER BY sap_date ASC`,
      [burnYear],
    ),
    pool.query<RowDataPacket[]>(
      `SELECT sap_id, sap_date, ticket_id, status, received_via, shiftboard_id,
              assigned_email
         FROM op_saps
        WHERE burn_year = ? AND status IN ('assigned', 'received')`,
      [burnYear],
    ),
    pool.query<RowDataPacket[]>(
      "SELECT `date`, datename FROM op_dates WHERE delete_date=false"
    ),
  ]);

  // Lookups.
  const dateToDayname = new Map<string, string>();
  for (const d of dateRows) dateToDayname.set(String(d.date), d.datename);

  const staffSet = new Set<number>(staffRows.map((r) => r.shiftboard_id));
  const otherSapSet = new Set<number>(otherSapRows.map((r) => r.shiftboard_id));
  const bsSet = new Set<number>(bsRows.map((r) => r.shiftboard_id));

  const missingTrainingsMap = new Map<number, string[]>();
  for (const r of trainingRows) {
    if (r.completed) continue;
    const list = missingTrainingsMap.get(r.shiftboard_id) ?? [];
    list.push(String(r.training_name));
    missingTrainingsMap.set(r.shiftboard_id, list);
  }
  const totalCspMap = new Map<number, number>();
  for (const r of totalCspRows)
    totalCspMap.set(r.shiftboard_id, Number(r.total_csp));

  const dayCspMap = new Map<number, Record<string, number>>();
  for (const r of dayCspRows) {
    const m = dayCspMap.get(r.shiftboard_id) ?? {};
    m[r.datename] = Number(r.day_csp);
    dayCspMap.set(r.shiftboard_id, m);
  }

  const firstShiftMap = new Map<number, string>();
  for (const r of firstShiftRows)
    if (r.first_date) firstShiftMap.set(r.shiftboard_id, String(r.first_date));

  const availablePool = availRows.map((r) => ({ sapDate: String(r.sap_date) }));
  const availableDates = availRows.map((r) => ({
    date: String(r.sap_date),
    dayname: dateToDayname.get(String(r.sap_date)) ?? null,
    count: Number(r.cnt),
  }));

  const assignByVol = new Map<number, Assignment>();
  const assignByEmail = new Map<string, Assignment>();
  for (const r of assignRows) {
    const a: Assignment = {
      sapId: r.sap_id,
      sapDate: String(r.sap_date),
      ticketId: r.ticket_id ? String(r.ticket_id) : null,
      status: r.status,
      receivedVia: r.received_via,
    };
    if (r.shiftboard_id) assignByVol.set(r.shiftboard_id, a);
    else if (r.assigned_email)
      assignByEmail.set(String(r.assigned_email).toLowerCase(), a);
  }

  const dayname = (date: string | null) =>
    date ? (dateToDayname.get(date) ?? null) : null;

  const openSunRow = dateRows.find((d) => d.datename === "OpenSun");
  const openSunDate = openSunRow ? String(openSunRow.date) : null;

  // #580
  const [exemptRows] = await pool.query<RowDataPacket[]>(
    `SELECT e.shiftboard_id FROM op_exemptions AS e
     WHERE e.requirement='sap-shifts'
       AND ${exemptSql("e.shiftboard_id", "e.requirement")}`
  );
  const shiftsExemptSet = new Set(exemptRows.map((r) => r.shiftboard_id));

  const volunteers = volRows.map((v) => {
    const isStaff = staffSet.has(v.shiftboard_id);
    const firstShiftDate = firstShiftMap.get(v.shiftboard_id) ?? null;
    const hasExternalSap = otherSapSet.has(v.shiftboard_id);
    const hasPreOpenShift = isPreOpenShift(firstShiftDate, openSunDate);
    // A Census SAP is early-access only. Non-staff volunteers whose first CSP
    // shift is Mon-or-later (no early access needed) or who already hold an
    // external SAP need none → auto resolves to None (null date + "None" label).
    const shiftsExempt = shiftsExemptSet.has(v.shiftboard_id);
    const needsNoCensusSap =
      !isStaff && (hasExternalSap || (!hasPreOpenShift && !shiftsExempt));
    const autoSapDate = needsNoCensusSap
      ? null
      : (pickAutoSap(autoTargetDay(firstShiftDate), availablePool)?.sapDate ??
        null);
    const requiredDays = buildRequiredDays(
      v.arrival_datename ?? "",
      dayCspMap.get(v.shiftboard_id) ?? {},
    );
    const totalCsp = totalCspMap.get(v.shiftboard_id) ?? 0;
    const assignment = assignByVol.get(v.shiftboard_id) ?? null;
    const dateOverride = v.sap_date_override
      ? String(v.sap_date_override)
      : null;
    // Parity by design: the same shared function evaluates eligibility here
    // and on the volunteer info page.
    const eligibility = evaluateSapEligibility({
      isStaff,
      shiftsExempt,
      hasExternalSap,
      bsSigned: bsSet.has(v.shiftboard_id),
      missingTrainings: missingTrainingsMap.get(v.shiftboard_id) ?? [],
      totalCsp,
      requiredDays,
      hasPreOpenShift,
      hasDateOverride: assignment !== null || dateOverride !== null,
    });
    return {
      kind: "volunteer" as const,
      shiftboardId: v.shiftboard_id,
      email: v.email ?? null,
      name: v.playa_name || v.world_name || `#${v.shiftboard_id}`,
      worldName: v.world_name || null,
      isStaff,
      shiftsExempt,
      autoLabel: isStaff ? "Staff" : needsNoCensusSap ? "None" : "Auto",
      firstShiftDate,
      firstShiftDayname: dayname(firstShiftDate),
      autoSapDate,
      autoSapDayname: dayname(autoSapDate),
      requiredDays,
      standing: eligibility.standing,
      missingSummary: eligibility.missingSummary,
      missingDetail: eligibility.missingDetail,
      totalCsp,
      dateOverride,
      notes: v.sap_notes != null ? String(v.sap_notes) : null,
      assignment,
    };
  });

  const offbook = offbookRows
    .filter((o) => o.linked_shiftboard_id === null)
    .map((o) => ({
      kind: "offbook" as const,
      shiftboardId: null,
      email: String(o.email),
      name: o.name || String(o.email),
      worldName: null,
      isStaff: false,
      shiftsExempt: false,
      autoLabel: "Auto",
      firstShiftDate: null,
      firstShiftDayname: null,
      autoSapDate: null,
      autoSapDayname: null,
      requiredDays: [],
      standing: null,
      missingSummary: [],
      missingDetail: [],
      totalCsp: 0,
      dateOverride: o.sap_date_override ? String(o.sap_date_override) : null,
      notes: o.notes != null ? String(o.notes) : null,
      assignment: assignByEmail.get(String(o.email).toLowerCase()) ?? null,
    }));

  // Earliest arrivals first; people with no computable first shift sort last.
  const people = [...volunteers, ...offbook].sort((a, b) => {
    const af = a.firstShiftDate ?? "9999-99-99";
    const bf = b.firstShiftDate ?? "9999-99-99";
    if (af !== bf) return af < bf ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return res
    .status(200)
    .json({ statusCode: 200, burnYear, availableDates, people });
};

export default withSuperAdmin(sapsPeople);
