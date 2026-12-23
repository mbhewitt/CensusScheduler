import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { buildIcsFeed } from "@/components/api/assignmentNotify";
import { ROLE_NO_LOGIN_ID } from "@/constants";
import { hasRole } from "@/lib/authz";
import { calendarFeedEnabled, hashFeedKey } from "@/lib/calendarFeed";
import { pool } from "lib/database";

// #798: one volunteer's shifts for a calendar app, which can't sign in, so
// the key in the address is the credential. It reads that person's shifts and
// nothing else. The access log drops query strings.
const shiftsFeed = async (req: NextApiRequest, res: NextApiResponse) => {
  const notFound = () =>
    res.status(404).json({ statusCode: 404, message: "Not found" });
  const { key } = req.query;
  if (!calendarFeedEnabled() || typeof key !== "string" || !key) {
    return notFound();
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }

  const [[volunteer]] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id FROM op_volunteers
    WHERE calendar_token_hash=? AND delete_volunteer=false`,
    [hashFeedKey(key)]
  );
  if (
    !volunteer ||
    (await hasRole(Number(volunteer.shiftboard_id), ROLE_NO_LOGIN_ID))
  ) {
    return notFound();
  }

  const [shifts] = await pool.query<RowDataPacket[]>(
    `SELECT vs.time_position_id, pt.position, sn.shift_name, sn.off_playa,
      st.start_time, st.end_time, st.canceled
    FROM op_volunteer_shifts AS vs
    JOIN op_shift_time_position AS stp
    ON stp.time_position_id=vs.time_position_id
    AND stp.remove_time_position=false
    JOIN op_position_type AS pt ON pt.position_type_id=stp.position_type_id
    JOIN op_shift_times AS st
    ON st.shift_times_id=stp.shift_times_id AND st.remove_shift_time=false
    JOIN op_shift_name AS sn ON sn.shift_name_id=st.shift_name_id
    WHERE vs.shiftboard_id=? AND vs.remove_shift=false
    AND st.start_time > DATE_SUB(NOW(), INTERVAL 1 YEAR)
    ORDER BY st.start_time`,
    [volunteer.shiftboard_id]
  );

  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Cache-Control", "private, max-age=900");
  return res
    .status(200)
    .end(buildIcsFeed(Number(volunteer.shiftboard_id), shifts));
};

export default shiftsFeed;
