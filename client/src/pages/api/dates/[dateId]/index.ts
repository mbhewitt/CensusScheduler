import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqDateItem } from "@/components/types/dates";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";
import { isDate } from "@/lib/shiftTimes";

const dates = async (req: NextApiRequest, res: NextApiResponse) => {
  const { dateId } = req.query;

  switch (req.method) {
    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update date
      const { date, name }: IReqDateItem = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(name) || !isDate(date)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name and date are required." });
      }

      await pool.query<RowDataPacket[]>(
        `UPDATE op_dates
        SET
          changed_by = ${actor()}, date=?,
          datename=?,
          update_date=true
        WHERE date_id=?`,
        [date, name, dateId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // delete
    // ------------------------------------------------------------
    case "DELETE": {
      // the dialog blocks this; same check server-side so a direct call
      // can't orphan live rows under a deleted parent (#876)
      const [dbInUse] = await pool.query<RowDataPacket[]>(
        `SELECT 1 FROM op_shift_times WHERE (start_date_id=? OR end_date_id=?) AND remove_shift_time=false LIMIT 1`,
        [dateId, dateId]
      );
      if (dbInUse.length > 0) {
        return res.status(409).json({
          statusCode: 409,
          message: "This date still has shift times. Remove them first.",
        });
      }
      // delete date
      await pool.query<RowDataPacket[]>(
        `UPDATE op_dates
        SET changed_by = ${actor()}, delete_date=true
        WHERE date_id=?`,
        [dateId]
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

// Super admin only, like the setup pages' AuthGate (#535, #687).
export default withWriteGuard(dates, "superadmin");
