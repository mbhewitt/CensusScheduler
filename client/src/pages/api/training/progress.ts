import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { NOW_PT } from "@/lib/content";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/training/progress (training:progress) → { courses, completed,
// missing }. ?past=1 adds shifts that have ended; ?csv=completed|missing
// downloads one list, of one course with ?course=<training id>. A course is
// completed when the volunteer holds its role, as for labels, SAPs and the
// shift sheets.
const NAME = "COALESCE(NULLIF(v.playa_name, ''), v.world_name)";

const COMPLETED = `
  SELECT t.training_name AS course, t.training_id AS trainingId,
    v.shiftboard_id AS shiftboardId, ${NAME} AS name,
    DATE_FORMAT(CONVERT_TZ(vr.ROW_START, 'UTC', 'America/Los_Angeles'),
      '%Y-%m-%d') AS recorded
  FROM op_trainings AS t
  JOIN op_volunteer_roles AS vr ON vr.role_id = t.role_id AND NOT vr.remove_role
  JOIN op_volunteers AS v
    ON v.shiftboard_id = vr.shiftboard_id AND NOT v.delete_volunteer
  WHERE NOT t.delete_training
  ORDER BY course, name`;

// signed up for a position that needs a course they don't have; soonest first
const MISSING = `
  SELECT DISTINCT st.start_time AS start, st.end_time AS end,
    DATE_FORMAT(COALESCE(d.date, st.start_time), '%Y-%m-%d') AS date,
    sn.shift_name AS shift,
    st.shift_times_id AS timeId, pt.position, v.shiftboard_id AS shiftboardId,
    ${NAME} AS name, t.training_name AS course, t.training_id AS trainingId
  FROM op_volunteer_shifts AS vs
  JOIN op_shift_time_position AS stp
    ON stp.time_position_id = vs.time_position_id AND NOT stp.remove_time_position
  JOIN op_shift_times AS st ON st.shift_times_id = stp.shift_times_id
    AND NOT st.remove_shift_time AND NOT st.canceled
  JOIN op_shift_name AS sn
    ON sn.shift_name_id = st.shift_name_id AND NOT sn.delete_shift
  JOIN op_position_type AS pt
    ON pt.position_type_id = stp.position_type_id AND NOT pt.delete_position
  JOIN op_position_trainings AS ptr
    ON ptr.position_type_id = pt.position_type_id
    AND NOT ptr.delete_position_training
  JOIN op_trainings AS t
    ON t.training_id = ptr.training_id AND NOT t.delete_training
  JOIN op_volunteers AS v
    ON v.shiftboard_id = vs.shiftboard_id AND NOT v.delete_volunteer
  LEFT JOIN op_volunteer_roles AS vr ON vr.shiftboard_id = v.shiftboard_id
    AND vr.role_id = t.role_id AND NOT vr.remove_role
  LEFT JOIN op_dates AS d ON d.date_id = st.start_date_id
  WHERE NOT vs.remove_shift AND vs.shiftboard_id > 0
    AND t.role_id IS NOT NULL AND vr.role_id IS NULL
    AND (? OR COALESCE(st.end_time, '9') >= DATE_FORMAT(${NOW_PT}, '%Y-%m-%d %H:%i'))
  ORDER BY start, shift, name, course`;

const CSV = {
  completed: ["course", "name", "shiftboardId", "recorded"],
  missing: [
    "date",
    "start",
    "end",
    "shift",
    "position",
    "name",
    "shiftboardId",
    "course",
  ],
};

// The BOM keeps Excel in UTF-8; a cell that would start a formula (volunteers
// type their own names) gets a leading quote.
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const progress = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const onPlaya = isOnPlayaRequest(req.cookies);
  if (!(await can(session, "training:progress", { onPlaya }))) {
    return res.status(403).json({ statusCode: 403, message: "Not allowed" });
  }
  const past = req.query.past === "1";
  const [[courses], [completed], [missing]] = await Promise.all([
    pool.query<RowDataPacket[]>(
      `SELECT training_id AS trainingId, training_name AS name FROM op_trainings
       WHERE NOT delete_training AND role_id IS NOT NULL ORDER BY name`
    ),
    pool.query<RowDataPacket[]>(COMPLETED),
    pool.query<RowDataPacket[]>(MISSING, [past]),
  ]);
  res.setHeader("Cache-Control", "no-store");

  const list = String(req.query.csv ?? "");
  if (list === "completed" || list === "missing") {
    const only = Number(req.query.course) || 0;
    const rows = (list === "completed" ? completed : missing).filter(
      (r) => !only || r.trainingId === only
    );
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="training-${list}.csv"`
    );
    return res
      .status(200)
      .send(
        "\uFEFF" +
          [CSV[list], ...rows.map((r) => CSV[list].map((k) => r[k]))]
            .map((r) => r.map(cell).join(",") + "\r\n")
            .join("")
      );
  }
  return res.status(200).json({ completed, courses, missing });
};

export default withAuth(progress);
