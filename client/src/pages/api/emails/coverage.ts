import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { NOW_PT } from "@/lib/content";
import { EMAIL_CATALOG, isOff } from "@/lib/emailCatalog";
import { REACHABLE_SIGNUP, SIGNUPS_AHEAD } from "@/lib/emailRules";
import { canEmailSql } from "@/lib/exclusions";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

export interface IResEmailCoverage {
  states: {
    emails: { name: string; off: boolean; sentBy: string }[];
    got: number; // of those people, how many were sent one of these emails
    label: string;
    people: number;
    who: string;
  }[];
}

const REACHABLE = `v.delete_volunteer = false AND COALESCE(v.email, '') <> ''
  AND ${canEmailSql("v.shiftboard_id")}`;

// Where a volunteer can be, the query for who is there now, and the catalog
// entries meant for them. days: how far back a sent email still counts.
const STATES = [
  {
    categories: ["welcome", "offseason-welcome", "welcome-back"],
    days: 90,
    label: "New, and due a welcome",
    sql: `SELECT v.email FROM op_volunteers v
      WHERE ${REACHABLE} AND v.created_at > DATE_SUB(NOW(), INTERVAL 90 DAY)`,
    who: "Accounts made in the last 90 days.",
  },
  {
    categories: ["training-reminder-*"],
    days: 365,
    label: "Signed up, training not done",
    sql: `SELECT DISTINCT v.email FROM ${SIGNUPS_AHEAD}
      JOIN op_position_trainings ptr ON ptr.position_type_id = stp.position_type_id
        AND ptr.delete_position_training = false
      JOIN op_trainings t ON t.training_id = ptr.training_id
        AND t.delete_training = false AND t.role_id IS NOT NULL
      WHERE ${REACHABLE_SIGNUP}
        AND NOT EXISTS (SELECT 1 FROM op_volunteer_roles vr
          WHERE vr.shiftboard_id = v.shiftboard_id AND vr.role_id = t.role_id
            AND vr.remove_role = false)`,
    who: "A shift ahead needs a training they have not finished.",
  },
  {
    categories: ["nudge"],
    days: 365,
    label: "Short of a role’s shift requirement",
    sql: `SELECT DISTINCT v.email FROM op_volunteers v
      JOIN op_volunteer_roles vr ON vr.shiftboard_id = v.shiftboard_id
        AND vr.remove_role = false
      JOIN op_roles r ON r.role_id = vr.role_id AND r.delete_role = false
      WHERE ${REACHABLE} AND r.census_shift_points >
        (SELECT COALESCE(SUM(stp.sap_points), 0) FROM op_volunteer_shifts vs
          JOIN op_shift_time_position stp ON stp.time_position_id = vs.time_position_id
            AND stp.remove_time_position = false
          WHERE vs.shiftboard_id = v.shiftboard_id AND vs.remove_shift = false)`,
    who: "Their role asks for more Census Shift Points than they have signed up for.",
  },
  {
    categories: ["shift-reminder-*"],
    days: 2,
    label: "Shift tomorrow",
    sql: `SELECT DISTINCT v.email FROM ${SIGNUPS_AHEAD}
      WHERE ${REACHABLE_SIGNUP}
        AND d.date = DATE_ADD(DATE(${NOW_PT}), INTERVAL 1 DAY)`,
    who: "On a shift that starts tomorrow.",
  },
  {
    categories: ["okta-sign-in-*"],
    days: 365,
    label: "Signed up, never signed in with a Burning Man account",
    sql: `SELECT DISTINCT v.email FROM ${SIGNUPS_AHEAD}
      WHERE ${REACHABLE_SIGNUP} AND COALESCE(v.okta_id, '') = ''`,
    who: "A shift ahead, and no sign-in through Okta, the Burning Man sign-in service.",
  },
  {
    categories: [],
    days: 365,
    label: "After the event",
    sql: `SELECT DISTINCT v.email FROM op_volunteers v
      JOIN op_volunteer_shifts vs ON vs.shiftboard_id = v.shiftboard_id
        AND vs.remove_shift = false AND vs.checked_in = 1
      JOIN op_shift_time_position stp ON stp.time_position_id = vs.time_position_id
      JOIN op_shift_times st ON st.shift_times_id = stp.shift_times_id
      JOIN op_dates d ON d.date_id = st.start_date_id
        AND d.date < DATE(${NOW_PT})
        AND d.date > DATE_SUB(DATE(${NOW_PT}), INTERVAL 1 YEAR)
      WHERE ${REACHABLE} AND NOT EXISTS
        (SELECT 1 FROM ${SIGNUPS_AHEAD.replace(/\bv\b/g, "v2").replace(/\bvs\b/g, "vs2")}
          WHERE vs2.shiftboard_id = v.shiftboard_id AND vs2.remove_shift = false)`,
    who: "Worked a shift in the past year and has none ahead.",
  },
];

// GET /api/emails/coverage (#753), Admin only: who no email reaches. Sends and
// writes nothing. Unsubscribed and Do Not Contact people are not counted.
const coverage = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }

  const states: IResEmailCoverage["states"] = [];
  for (const { categories, days, label, sql, who } of STATES) {
    const sent = categories.length
      ? categories.map(() => "category LIKE ?").join(" OR ")
      : "FALSE";
    const [[row]] = await pool.query<RowDataPacket[]>(
      `SELECT COUNT(*) AS people, COUNT(q.\`to\`) AS got
       FROM (${sql}) s
       LEFT JOIN (SELECT DISTINCT \`to\` FROM op_email_queue
         WHERE state IN ('queued', 'sending', 'sent')
           AND enqueued_at > DATE_SUB(NOW(), INTERVAL ${days} DAY)
           AND (${sent})) q ON q.\`to\` = s.email`,
      categories.map((c) => c.replace("*", "%"))
    );
    states.push({
      emails: EMAIL_CATALOG.filter((k) => categories.includes(k.category)).map(
        (k) => ({ name: k.name, off: isOff(k), sentBy: k.sentBy })
      ),
      got: Number(row.got),
      label,
      people: Number(row.people),
      who,
    });
  }
  return res.status(200).json({ states } satisfies IResEmailCoverage);
};

export default withSuperAdmin(coverage);
