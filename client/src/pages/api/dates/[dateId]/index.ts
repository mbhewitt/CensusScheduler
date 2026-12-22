import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import { notifyRescheduled } from "@/components/api/assignmentNotify";
import type { IReqDateItem } from "@/components/types/dates";
import { isDate } from "@/lib/shiftTimes";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

// #254: shift times carry their own "YYYY-MM-DD HH:mm", so a new day on the
// date row has to move them too. A time belongs to the day it starts, and one
// that runs past midnight keeps its length. People on a shift that hadn't
// started are told, as for any reschedule (#731).
const STAMPED = "'____-__-__ %'";
const END_DATE_ID = `IF(end_time LIKE ${STAMPED}, (SELECT date_id FROM op_dates WHERE date = LEFT(end_time, 10) AND delete_date=false LIMIT 1), end_date_id)`;

const moveShiftTimes = async (dateId: number, date: string) => {
  const [upcoming] = await pool.query<RowDataPacket[]>(
    `SELECT shift_times_id, start_time, end_time
    FROM op_shift_times
    WHERE start_date_id=?
    AND remove_shift_time=false AND canceled=false
    AND start_time > DATE_FORMAT(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'), '%Y-%m-%d %H:%i')`,
    [dateId]
  );
  // end first: counting the days it spans needs the old start_time
  await pool.query(
    `UPDATE op_shift_times
    SET
      changed_by = ${actor()}, update_shift_time=true,
      end_time=IF(start_time LIKE ${STAMPED} AND end_time LIKE ${STAMPED}, CONCAT(DATE_ADD(?, INTERVAL DATEDIFF(LEFT(end_time, 10), LEFT(start_time, 10)) DAY), SUBSTRING(end_time, 11)), end_time),
      start_time=IF(start_time LIKE ${STAMPED}, CONCAT(?, SUBSTRING(start_time, 11)), start_time),
      end_date_id=${END_DATE_ID}
    WHERE start_date_id=? AND remove_shift_time=false`,
    [date, date, dateId]
  );
  // one that only ends on this day stays put, and no longer ends on this date
  await pool.query(
    `UPDATE op_shift_times
    SET changed_by = ${actor()}, end_date_id=${END_DATE_ID}
    WHERE end_date_id=? AND NOT start_date_id <=> ? AND remove_shift_time=false`,
    [dateId, dateId]
  );
  for (const t of upcoming) {
    await pool.query(
      `UPDATE op_shift_times SET changed_by = ${actor()}, rescheduled_at=NOW() WHERE shift_times_id=?`,
      [t.shift_times_id]
    );
    await notifyRescheduled(
      pool,
      t.shift_times_id,
      `${t.start_time}–${String(t.end_time).slice(11)}`
    );
  }
};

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

      const [[before]] = await pool.query<RowDataPacket[]>(
        `SELECT date FROM op_dates WHERE date_id=?`,
        [dateId]
      );
      await pool.query<RowDataPacket[]>(
        `UPDATE op_dates
        SET
          changed_by = ${actor()}, date=?,
          datename=?,
          update_date=true
        WHERE date_id=?`,
        [date, name, dateId]
      );
      if (before && before.date !== date) {
        await moveShiftTimes(Number(dateId), date);
      }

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
