import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IResDateRowItem } from "@/components/types/dates";
import { generateId } from "@/utils/generateId";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";
import { isDate } from "@/lib/shiftTimes";

const calendar = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all dates
      const [dbDateList] = await pool.query<RowDataPacket[]>(
        `SELECT
          date_id,
          date,
          datename
        FROM op_dates
        WHERE delete_date=false`
      );

      const resDateList = dbDateList.map(({ date_id, date, datename }) => {
        const resDateItem: IResDateRowItem = {
          date,
          id: date_id,
          name: datename,
        };

        return resDateItem;
      });

      return res.status(200).json(resDateList);
    }

    // post
    // ------------------------------------------------------------
    case "POST": {
      // create date
      const { date, name } = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(name) || !isDate(date)) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "A name and date are required." });
      }
      const dateIdNew = await generateId(
        `SELECT date_id
        FROM op_dates
        WHERE date_id=?`
      );

      await pool.query(
        `INSERT INTO op_dates (
          changed_by, create_date,
          delete_date,
          date_id,
          date,
          datename
        )
        VALUES (${actor()}, true, false, ?, ?, ?)`,
        [dateIdNew, date, name]
      );

      return res.status(201).json({
        statusCode: 201,
        message: "Created",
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
export default withWriteGuard(calendar, "superadmin");
