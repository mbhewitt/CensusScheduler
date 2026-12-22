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
// date row has to move them too. People on a shift that hadn't started are
// told, as for any reschedule (#731).
const moveShiftTimes = async (dateId: number, date: string) => {
  const [upcoming] = await pool.query<RowDataPacket[]>(
    `SELECT shift_times_id, start_time, end_time
    FROM op_shift_times
    WHERE (start_date_id=? OR end_date_id=?)
    AND remove_shift_time=false AND canceled=false
    AND start_time > DATE_FORMAT(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles'), '%Y-%m-%d %H:%i')`,
    [dateId, dateId]
  );
  await pool.query(
    `UPDATE op_shift_times
    SET
      changed_by = ${actor()}, update_shift_time=true,
      start_time=IF(start_date_id=? AND start_time LIKE '____-__-__ %', CONCAT(?, SUBSTRING(start_time, 11)), start_time),
      end_time=IF(end_date_id=? AND end_time LIKE '____-__-__ %', CONCAT(?, SUBSTRING(end_time, 11)), end_time)
    WHERE (start_date_id=? OR end_date_id=?) AND remove_shift_time=false`,
    [dateId, date, dateId, date, dateId, dateId]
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
