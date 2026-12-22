import type { RowDataPacket } from "mysql2";
import type { NextApiResponse } from "next";

import { withSuperAdmin } from "@/lib/withSuperAdmin";
import type { IResStaffingShift } from "@/components/types/staffing";
import { csvCell } from "@/utils/csv";
import { formatDateDB, formatTime } from "@/utils/formatDateTime";
import { pool } from "lib/database";

// #578 GET: every live on-playa shift time with filled / slots per position.
// ?format=csv is the same thing, one row per shift time and position.
const staffing = withSuperAdmin(async (req, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT d.date, d.datename, sn.shift_name, st.shift_times_id,
      st.start_time, st.end_time, pt.position, stp.slots,
      (SELECT COUNT(*) FROM op_volunteer_shifts AS vs
        JOIN op_volunteers AS v
          ON v.shiftboard_id=vs.shiftboard_id AND v.delete_volunteer=false
        WHERE vs.time_position_id=stp.time_position_id
          AND vs.remove_shift=false) AS filled
    FROM op_shift_times AS st
    JOIN op_shift_name AS sn
      ON sn.shift_name_id=st.shift_name_id AND sn.delete_shift=false
      AND COALESCE(sn.off_playa, false)=false
    LEFT JOIN op_dates AS d ON d.date_id=st.start_date_id
    JOIN op_shift_time_position AS stp
      ON stp.shift_times_id=st.shift_times_id AND stp.remove_time_position=false
    JOIN op_position_type AS pt ON pt.position_type_id=stp.position_type_id
    WHERE st.remove_shift_time=false AND st.canceled=false
    ORDER BY sn.shift_name, d.date, st.start_time, st.shift_times_id,
      pt.lead DESC, pt.position`
  );

  if (req.query.format === "csv") {
    const lines: (string | number)[][] = [
      ["Date", "Day", "Start and end", "Shift", "Position", "Filled", "Slots"],
      ...rows.map((r) => [
        r.date ? formatDateDB(r.date) : "",
        r.datename ?? "",
        formatTime(r.start_time ?? "", r.end_time ?? ""),
        r.shift_name,
        r.position,
        Number(r.filled),
        r.slots,
      ]),
    ];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="census-staffing.csv"'
    );
    return res
      .status(200)
      .send(lines.map((l) => l.map(csvCell).join(",")).join("\n") + "\n");
  }

  const shifts = new Map<number, IResStaffingShift>();
  for (const r of rows) {
    let shift = shifts.get(r.shift_times_id);
    if (!shift) {
      shift = {
        date: r.date ?? "",
        dateName: r.datename ?? "",
        endTime: r.end_time ?? "",
        positions: [],
        startTime: r.start_time ?? "",
        timeId: r.shift_times_id,
        type: r.shift_name,
      };
      shifts.set(r.shift_times_id, shift);
    }
    shift.positions.push({
      filled: Number(r.filled),
      name: r.position,
      slots: r.slots,
    });
  }
  return res.status(200).json([...shifts.values()]);
});

export default staffing;
