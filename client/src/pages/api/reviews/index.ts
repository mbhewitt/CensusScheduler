import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResReviewItem } from "@/components/types/reviews";
import { reviewAuthors } from "@/lib/authorship";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { canEach } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

const fail = (res: NextApiResponse, statusCode: number, message: string) =>
  res.status(statusCode).json({ statusCode, message });
const REFUSED = "Only shift leads and coordinators read reviews.";

// GET /api/reviews (#229): every signup with its review, for coordinators,
// Managers and Admins. With ?timeId= it is about the people on that shift: its
// leads get those people's signups on this shift type, lead positions left out
// (R5). Never the viewer's own.
const reviews = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "GET") return fail(res, 405, "Method not allowed");
  const viewer = session.shiftboardId;
  const onPlaya = isOnPlayaRequest(req.cookies);
  const general = async (permission: "reviews:view" | "reviews:write") =>
    (await canEach(session, permission, { onPlaya }, [undefined]))[0];
  // grants that aren't tied to one shift
  const [viewsAll, writesAll] = await Promise.all([
    general("reviews:view"),
    general("reviews:write"),
  ]);

  const where = ["vs.shiftboard_id <> ?"];
  const params: unknown[] = [viewer];
  let typeName = "";
  if (req.query.timeId === undefined) {
    if (!viewsAll) return fail(res, 403, REFUSED);
  } else {
    const shiftTimesId = Number(req.query.timeId);
    const [[shift]] = await pool.query<RowDataPacket[]>(
      `SELECT sn.shift_name_id, sn.shift_name
       FROM op_shift_times AS st
       JOIN op_shift_name AS sn ON sn.shift_name_id = st.shift_name_id
       WHERE st.shift_times_id = ? AND NOT st.remove_shift_time`,
      [shiftTimesId || 0]
    );
    if (!shift) return fail(res, 404, "Shift not found.");
    typeName = shift.shift_name;
    const [onShift] = await pool.query<RowDataPacket[]>(
      `SELECT DISTINCT vs.shiftboard_id
       FROM op_volunteer_shifts AS vs
       JOIN op_shift_time_position AS stp
         ON stp.time_position_id = vs.time_position_id
         AND NOT stp.remove_time_position
       WHERE stp.shift_times_id = ? AND NOT vs.remove_shift`,
      [shiftTimesId]
    );
    const people = onShift.map((r) => Number(r.shiftboard_id));
    const sees = await canEach(
      session,
      "reviews:view",
      { onPlaya, shiftTimesId },
      people
    );
    const visible = people.filter((_, i) => sees[i]);
    if (!viewsAll && !visible.length) return fail(res, 403, REFUSED);
    where.push("vs.shiftboard_id IN (?)");
    params.push(viewsAll ? [0, ...people] : visible);
    if (!viewsAll) {
      where.push("st.shift_name_id = ?", "NOT COALESCE(pt.`lead`, 0)");
      params.push(shift.shift_name_id);
    }
  }

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT vs.shiftboard_id, vs.time_position_id, vs.checked_in, vs.rating,
       vs.notes, v.playa_name, v.world_name, st.shift_times_id, sn.shift_name,
       DATE_FORMAT(st.start_time, '%Y-%m-%d %H:%i') AS start_time,
       st.start_time <= DATE_ADD(
         CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'), INTERVAL 2 HOUR
       ) AS is_past,
       COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position
     FROM op_volunteer_shifts AS vs
     JOIN op_shift_time_position AS stp
       ON stp.time_position_id = vs.time_position_id
       AND NOT stp.remove_time_position
     JOIN op_shift_times AS st
       ON st.shift_times_id = stp.shift_times_id AND NOT st.remove_shift_time
     JOIN op_shift_name AS sn
       ON sn.shift_name_id = st.shift_name_id AND NOT sn.delete_shift
     JOIN op_position_type AS pt
       ON pt.position_type_id = stp.position_type_id AND NOT pt.delete_position
     JOIN op_volunteers AS v
       ON v.shiftboard_id = vs.shiftboard_id AND NOT v.delete_volunteer
     WHERE NOT vs.remove_shift AND ${where.join(" AND ")}
     ORDER BY st.start_time DESC, v.playa_name COLLATE utf8mb4_general_ci`,
    params
  );

  // writing goes by each row's own shift (a lead reviews shifts they led)
  const writable = new Set<string>();
  const byShift = new Map<number, number[]>();
  for (const r of writesAll ? [] : rows) {
    const id = Number(r.shift_times_id);
    byShift.set(id, [...(byShift.get(id) ?? []), Number(r.shiftboard_id)]);
  }
  await Promise.all(
    [...byShift].map(async ([shiftTimesId, ids]) => {
      const may = await canEach(
        session,
        "reviews:write",
        { onPlaya, shiftTimesId },
        ids
      );
      ids.forEach((id, i) => may[i] && writable.add(`${shiftTimesId}:${id}`));
    })
  );

  const reviewed = rows.filter((r) => r.rating !== null || r.notes);
  const authors = await reviewAuthors(
    [...new Set(reviewed.map((r) => Number(r.shiftboard_id)))],
    [...new Set(reviewed.map((r) => Number(r.time_position_id)))]
  );
  const items: IResReviewItem[] = rows.map((r) => ({
    canReview:
      writesAll || writable.has(`${r.shift_times_id}:${r.shiftboard_id}`),
    isCheckedIn: Boolean(r.checked_in),
    isPast: Boolean(r.is_past),
    notes: r.notes ?? "",
    playaName: r.playa_name ?? "",
    positionName: r.position,
    rating: r.rating,
    shiftboardId: Number(r.shiftboard_id),
    shiftTimesId: Number(r.shift_times_id),
    startTime: r.start_time,
    timePositionId: Number(r.time_position_id),
    typeName: r.shift_name,
    worldName: r.world_name ?? "",
    written:
      authors.get(`${r.shiftboard_id}:${r.time_position_id}`) ?? null,
  }));
  return res.status(200).json({ reviews: items, typeName });
};

export default withAuth(reviews);
