import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { ARRIVAL_DATENAMES } from "@/constants";
import { NOW_PT } from "@/lib/content";
import { getFact } from "@/lib/facts";
import { getSeasonFor, SEASON_SETTING } from "@/lib/season";
import { EMBARGOED_UNTIL_SQL, PUBLISH_CLOSED_SQL } from "@/lib/shiftRelease";
import { htmlToText } from "@/utils/richText";
import { pool } from "lib/database";

// The event calendar's own day names. op_dates also gets a row, named after its
// date, for any off-season shift day (lib/shiftTimes): those aren't the event.
const EVENT_DAYS = [
  ...ARRIVAL_DATENAMES,
  "PostMon",
  "PostTue",
  "PostWed",
  "PostThur",
  "PostFri",
];

// GET /api/season → { season, auto, chosen, year, surveyLink } for the Home
// message (#784). Editors choose through /api/content/setting.home.season.
// Public (middleware): signed-out Home shows it. Nothing about people.
const season = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const [[dates]] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(MIN(date), '%Y-%m-%d') AS eventStart,
       DATE_FORMAT(MAX(date), '%Y-%m-%d') AS eventEnd,
       DATE_FORMAT(${NOW_PT}, '%Y-%m-%d') AS today
     FROM op_dates WHERE delete_date = false AND datename IN (?)`,
    [EVENT_DAYS]
  );
  // upcoming on-playa shifts anyone could see: released, not canceled, not
  // training; a position is open while filled < slots
  const [[shifts]] = await pool.query<RowDataPacket[]>(
    `SELECT MIN(st.start_time) AS nextShift,
       SUM(stp.slots > (SELECT COUNT(*) FROM op_volunteer_shifts vs
         WHERE vs.time_position_id = stp.time_position_id
           AND vs.remove_shift = false AND vs.shiftboard_id > 0)) AS openPositions
     FROM op_shift_times st
     JOIN op_shift_name sn ON sn.shift_name_id = st.shift_name_id
       AND sn.delete_shift = false AND sn.off_playa = false
     LEFT JOIN op_shift_category sc ON sc.shift_category_id = sn.shift_category_id
       AND sc.delete_category = false
     JOIN op_shift_time_position stp ON stp.shift_times_id = st.shift_times_id
       AND stp.remove_time_position = false
     WHERE st.remove_shift_time = false AND st.canceled = false
       AND st.start_time > ${NOW_PT}
       AND COALESCE(sc.department, '') <> 'Training'
       AND ${EMBARGOED_UNTIL_SQL} IS NULL AND NOT ${PUBLISH_CLOSED_SQL}`
  );
  const link = await getFact(pool, "fact.survey.link");
  const [[setting]] = await pool.query<RowDataPacket[]>(
    "SELECT html FROM op_content WHERE slug = ? AND valid_to IS NULL AND NOT is_draft",
    [SEASON_SETTING]
  );

  return res.status(200).json(
    getSeasonFor(
      {
        eventEnd: dates.eventEnd,
        eventStart: dates.eventStart,
        nextShift: shifts.nextShift,
        openPositions: Number(shifts.openPositions ?? 0),
        surveyLink:
          link && !/^https?:\/\//i.test(link) ? `https://${link}` : link,
        today: dates.today,
      },
      htmlToText(setting?.html ?? "")
    )
  );
};

export default season;
