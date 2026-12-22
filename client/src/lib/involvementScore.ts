import type { RowDataPacket } from "mysql2";

import { pool } from "lib/database";

// #771: the Census involvement score, from the permanent shift record
// (op_shift_history, #808). Decided on #771 (Mew 2026-10-02, 11/11, 11/27);
// the no-show penalty, Core Crew bonus and decay keep the old postplaya.php
// values until they're discussed (Mew 2026-11-27).
//
//   score = 16 × ( Σ shift value × decay + 25 if Core Crew )
//   value = canceled          : CSP × lead × sampling (counts, never a penalty)
//           not checked in    : −1 (0 if the shift was rescheduled, #731)
//           CSP > 0           : CSP × lead × sampling × review
//           off-playa, CSP 0  : 0.25 (meetings, Mew 11/11)
//           on-playa, CSP 0   : hours / 4
//   lead     = lead 2, critical 1.5, else 1
//   sampling = a "… Sampling" category 1.5 (not Random Sampling Training)
//   review   = exceeds / leadership 1.25, needs coaching 0.25, not a good
//              fit 0.1, else 1
//   decay    = by burn year before `asOfYear`: 0–1 ×1, 2 ×0.5, 3 ×0.25, older ×0.1
// ponytail: reads the archive only, so this season's shifts count once its
// burn year is loaded into op_shift_history (etl/shift_history.py).
const valueSql = (asOfYear: number) => {
  const age = `(${Math.trunc(asOfYear)} - h.burn_year)`;
  const lead =
    "CASE WHEN h.is_lead THEN 2 WHEN h.is_critical THEN 1.5 ELSE 1 END";
  const sampling =
    "CASE WHEN h.shift_category LIKE '%Sampling' THEN 1.5 ELSE 1 END";
  const review = `CASE WHEN h.score_scale = 'app1-5' AND h.raw_score = 1 THEN 0.1
    WHEN h.score = 2 THEN 0.25 WHEN h.score = 4 THEN 1.25 ELSE 1 END`;
  return `(CASE
      WHEN h.canceled THEN h.csp * ${lead} * ${sampling}
      WHEN NOT h.checked_in THEN IF(h.penalty_exempt, 0, -1)
      WHEN h.csp > 0 THEN h.csp * ${lead} * ${sampling} * ${review}
      WHEN h.off_playa THEN 0.25
      ELSE h.hours / 4
    END) * (CASE WHEN ${age} <= 1 THEN 1 WHEN ${age} = 2 THEN 0.5
      WHEN ${age} = 3 THEN 0.25 ELSE 0.1 END)`;
};

// shiftboard_id → score as of burn year `asOfYear` (people with none → 0).
export const involvementScores = async (
  ids: number[],
  asOfYear: number
): Promise<Map<number, number>> => {
  if (!ids.length) return new Map();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, ROUND(16 * SUM(pts)) AS score FROM (
      SELECT COALESCE(a.primary_shiftboard_id, h.shiftboard_id) AS id, ${valueSql(asOfYear)} AS pts
      FROM op_shift_history h
      LEFT JOIN op_volunteer_aliases a ON a.secondary_shiftboard_id = h.shiftboard_id
      WHERE COALESCE(a.primary_shiftboard_id, h.shiftboard_id) IN (?) AND h.burn_year <= ?
      UNION ALL
      SELECT shiftboard_id, 25 FROM op_volunteers
      WHERE core_crew AND shiftboard_id IN (?)
    ) x GROUP BY id`,
    [ids, asOfYear, ids]
  );
  return new Map(rows.map((r) => [Number(r.id), Number(r.score)]));
};
