import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResShiftEligibilityItem } from "@/components/types/shifts";
import { isOwnerOrAdmin } from "@/lib/authz";
import { hiddenFromSql } from "@/lib/exclusions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// Read-only. The shift list's per-viewer view (#520, Mew 2026-11-27: a position
// counts as open only if the viewer holds its required role). One entry per
// shift with a position this volunteer lacks the role for; every other shift is
// right with the /api/shifts counts and is left out. Sign-up itself is enforced
// by checkShiftAdd, and the add dialog still lists every position.
const shiftEligibility = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { shiftboardId } = req.query;

  if (!(await isOwnerOrAdmin(session, Number(shiftboardId)))) {
    return res
      .status(403)
      .json({ statusCode: 403, message: "Forbidden" });
  }

  switch (req.method) {
    case "GET": {
      // One row per (shift, position). Positions hidden from the volunteer
      // (#848) are left out entirely, as /api/shifts leaves them out.
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT
          st.shift_times_id AS timeId,
          stp.slots,
          (SELECT COUNT(*)
             FROM op_volunteer_shifts AS vs
             JOIN op_volunteers AS v
               ON v.shiftboard_id = vs.shiftboard_id
               AND v.delete_volunteer = false
             WHERE vs.time_position_id = stp.time_position_id
               AND vs.remove_shift = false) AS filled,
          r.role AS roleName,
          (r.role_id IS NOT NULL AND NOT EXISTS (
             SELECT 1 FROM op_volunteer_roles AS vr
             WHERE vr.role_id = r.role_id
               AND vr.shiftboard_id = ?
               AND vr.remove_role = false)) AS locked
        FROM op_shift_times AS st
        JOIN op_shift_time_position AS stp
          ON stp.shift_times_id = st.shift_times_id
          AND stp.remove_time_position = false
        JOIN op_position_type AS pt
          ON pt.position_type_id = stp.position_type_id
          AND pt.delete_position = false
        JOIN op_shift_name AS sn
          ON sn.shift_name_id = st.shift_name_id
        LEFT JOIN op_roles AS r
          ON r.role_id = pt.role_id
        WHERE st.remove_shift_time = false
          AND st.canceled = false
          AND NOT ${hiddenFromSql("?")}`,
        [Number(shiftboardId), Number(shiftboardId), Number(shiftboardId)]
      );

      const byShift = new Map<number, RowDataPacket[]>();
      for (const row of rows) {
        byShift.set(row.timeId, [...(byShift.get(row.timeId) ?? []), row]);
      }

      const hasRoom = (row: RowDataPacket) =>
        Number(row.filled) < Number(row.slots);
      const names = (list: RowDataPacket[]) => [
        ...new Set<string>(list.map((row) => row.roleName)),
      ];
      const eligibility: Record<number, IResShiftEligibilityItem> = {};
      for (const [timeId, positionList] of byShift) {
        const locked = positionList.filter((row) => row.locked);
        if (locked.length === 0) continue;
        const mine = positionList.filter((row) => !row.locked);
        const isOpen = mine.some(hasRoom);
        // name the role(s) that would open a spot; when the volunteer can take
        // nothing here, name them even if the shift is full, so they know not
        // to wait for an opening
        const lockedOpen = locked.filter(hasRoom);
        eligibility[timeId] = {
          isOpen,
          roles: isOpen
            ? []
            : lockedOpen.length
              ? names(lockedOpen)
              : mine.length === 0
                ? names(locked)
                : [],
          slotsFilled: mine.reduce((sum, row) => sum + Number(row.filled), 0),
          slotsTotal: mine.reduce((sum, row) => sum + Number(row.slots), 0),
        };
      }

      return res.status(200).json(eligibility);
    }

    default: {
      return res
        .status(404)
        .json({ statusCode: 404, message: "Not found" });
    }
  }
};

export default withAuth(shiftEligibility);
