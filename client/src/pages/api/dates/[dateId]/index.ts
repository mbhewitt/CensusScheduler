import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqDateItem } from "@/components/types/dates";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const dates = async (req: NextApiRequest, res: NextApiResponse) => {
  const { dateId } = req.query;

  switch (req.method) {
    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update date
      const { date, name }: IReqDateItem = JSON.parse(req.body);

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
