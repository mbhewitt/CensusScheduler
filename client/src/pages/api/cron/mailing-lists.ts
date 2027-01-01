import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { ROLE_DO_NOT_CONTACT_ID } from "@/constants";
import { actor, withSystem } from "@/lib/actor";
import { isMailingList, planListSync } from "@/lib/mailingLists";
import { pool } from "lib/database";

// POST /api/cron/mailing-lists: etl/list_optins.py sends one Google list's real
// members and gets back who to add and who to take off. Bearer CRON_SECRET.
// Body: { list, members, refused?, dryRun? } → 200 { add, remove, seen }, where
// refused = addresses it could not change (Google won't take the address, or the
// person manages the list): their box goes back to what the real list says.
const isEmailList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((e) => typeof e === "string");

const mailingLists = async (req: NextApiRequest, res: NextApiResponse) => {
  const {
    dryRun,
    list,
    members,
    refused = [],
  } = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
  // every list has an owner, so an empty one is a failed read: acting on it
  // would untick everybody
  if (
    !isMailingList(list) ||
    !isEmailList(members) ||
    !members.length ||
    !isEmailList(refused)
  ) {
    return res.status(400).json({
      statusCode: 400,
      message: "Need list, its members (not empty) and refused as emails",
    });
  }

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT
      v.shiftboard_id, v.email, m.wants, m.on_list,
      EXISTS (
        SELECT 1 FROM op_volunteer_roles AS vr
        WHERE vr.shiftboard_id = v.shiftboard_id
          AND vr.role_id = ? AND vr.remove_role = false
      ) AS do_not_contact
    FROM op_volunteers AS v
    LEFT JOIN op_mailing_list AS m
      ON m.shiftboard_id = v.shiftboard_id AND m.list = ?
    WHERE v.delete_volunteer = false AND v.email <> ''`,
    [ROLE_DO_NOT_CONTACT_ID, list]
  );
  const { add, remove, seen } = planListSync(
    rows.map((r) => ({
      doNotContact: Boolean(r.do_not_contact),
      email: r.email,
      onList: Boolean(r.on_list),
      shiftboardId: r.shiftboard_id,
      wants: Boolean(r.wants),
    })),
    members,
    refused
  );

  if (seen.length && !dryRun) {
    await pool.query(
      `INSERT INTO op_mailing_list (shiftboard_id, list, wants, on_list, changed_by)
       VALUES ${seen.map(() => `(?, ?, ?, ?, ${actor()})`).join(", ")}
       ON DUPLICATE KEY UPDATE
         wants = VALUES(wants),
         on_list = VALUES(on_list),
         changed_by = VALUES(changed_by)`,
      seen.flatMap((s) => [s.shiftboardId, list, s.isMember, s.isMember])
    );
  }
  return res.status(200).json({ add, remove, seen: seen.length });
};

export default withSystem("mailing-lists", mailingLists);
