// A volunteer's past signups, one row each: the permanent record
// (op_shift_history) plus this season's past shifts from the live tables for
// burn years not loaded into it yet. Shared by the lifetime numbers (#839) and
// the past shifts list (#111). No review scores or notes.
const BURN_END = (d: string) =>
  `(DATE(CONCAT(YEAR(${d}), '-09-01')) + INTERVAL ((7 - WEEKDAY(DATE(CONCAT(YEAR(${d}), '-09-01')))) % 7 + 7) DAY)`;
const BURN_YEAR = (d: string) => `(YEAR(${d}) + (${d} > ${BURN_END(d)}))`;
const DAY = "COALESCE(d.date, DATE(st.start_time))";
const MINUTE = "'%Y-%m-%d %H:%i'";

// takes the shiftboard id twice
export const PAST_SHIFTS_SQL = `
  SELECT
    h.burn_year, h.date, DATE_FORMAT(h.start_time, ${MINUTE}) AS start_time,
    DATE_FORMAT(h.end_time, ${MINUTE}) AS end_time, h.department, h.shift_name,
    COALESCE(h.alias, h.position) AS position, h.hours, h.csp, h.canceled,
    h.checked_in
  FROM op_shift_history h
  WHERE h.shiftboard_id = ?
  UNION ALL
  SELECT
    ${BURN_YEAR(DAY)}, ${DAY}, st.start_time, st.end_time, sc.department,
    sn.shift_name, COALESCE(NULLIF(stp.position_alias, ''), pt.position),
    COALESCE(TIMESTAMPDIFF(MINUTE, st.start_time, st.end_time), 0) / 60,
    COALESCE(stp.sap_points, 0), st.canceled, vs.checked_in
  FROM op_volunteer_shifts vs
  JOIN op_shift_time_position stp ON stp.time_position_id = vs.time_position_id
  JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
  JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
  LEFT JOIN op_position_type pt ON pt.position_type_id = stp.position_type_id
  LEFT JOIN op_shift_category sc ON sc.shift_category_id = sn.shift_category_id
  LEFT JOIN op_dates d ON d.date_id = st.start_date_id
  WHERE vs.shiftboard_id = ? AND vs.remove_shift = false
    AND ${DAY} < DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'))
    AND ${BURN_YEAR(DAY)} > (SELECT COALESCE(MAX(burn_year), 0) FROM op_shift_history)
`;
