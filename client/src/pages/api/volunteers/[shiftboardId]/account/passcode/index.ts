import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IReqPasscode } from "@/components/types/volunteers";
import { pool } from "lib/database";
import { withAuth } from "@/lib/withAuth";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { isAdmin } from "@/lib/authz";
import { can } from "@/lib/permissions";
import { actor } from "@/lib/actor";

const volunteers = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { shiftboardId } = req.query;

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    // Self-only reveal. An admin can SET someone else's passcode (PATCH
    // below — now owner-or-admin gated, #350), but nobody — including
    // admins — can READ an existing one through this endpoint.
    // Per Mew 2026-05-25.
    case "GET": {
      const requestId = Number(shiftboardId);
      if (!session || session.shiftboardId !== requestId) {
        return res.status(403).json({
          statusCode: 403,
          message: "Forbidden",
        });
      }
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT passcode
        FROM op_volunteers
        WHERE shiftboard_id=?
        LIMIT 1`,
        [requestId]
      );
      if (rows.length === 0) {
        return res.status(404).json({
          statusCode: 404,
          message: "Not found",
        });
      }
      return res.status(200).json({
        statusCode: 200,
        passcode: rows[0].passcode ?? "",
      });
    }

    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // #940 R2: by grant — everyone sets their own; Admins and ResetPassword
      // reset anyone's
      if (
        !(await can(session, "volunteer_passcode:reset", {
          onPlaya: isOnPlayaRequest(req.cookies),
          subjectShiftboardId: Number(shiftboardId),
        })) ||
        // hard rule: ResetPassword can't take over an Admin (#940 review)
        (Number(shiftboardId) !== session.shiftboardId &&
          (await isAdmin(Number(shiftboardId))) &&
          !(await isAdmin(session.shiftboardId)))
      ) {
        return res.status(403).json({ statusCode: 403, message: "Forbidden" });
      }

      // update volunteer passcode
      const { passcode }: IReqPasscode = JSON.parse(req.body);
      // #852: the form's rule, 4 digits
      if (!/^\d{4}$/.test(String(passcode ?? ""))) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Passcode must be 4 digits" });
      }

      await pool.query<RowDataPacket[]>(
        `UPDATE op_volunteers
        SET
          changed_by = ${actor()}, passcode=?,
          update_volunteer=true
        WHERE shiftboard_id=?`,
        [passcode, shiftboardId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // default
    // ------------------------------------------------------------
    default: {
      // send error message
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default withAuth(volunteers);
