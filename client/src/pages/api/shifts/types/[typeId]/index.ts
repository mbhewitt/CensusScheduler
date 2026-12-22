import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import {
  notifyCancelFlip,
  notifyRescheduled,
} from "@/components/api/assignmentNotify";
import {
  IReqShiftTypeItem,
  IResShiftTypeCurrent,
  IResShiftTypeInformation,
  IResShiftTypePositionItem,
  IResShiftTypeTimeItem,
} from "@/components/types/shifts/types";
import { actor, actorDevice } from "@/lib/actor";
import { toDescriptionHtml } from "@/lib/content";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { canFlipCanceled } from "@/lib/permissions";
import { staleDraftProblem, typeVersion } from "@/lib/staleDraft";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { isDupEntry } from "@/lib/shiftTimes";
import { inTransaction } from "@/lib/transaction";
import { dupMessage, handleTimeListAdd } from "@/pages/api/shifts/types";
import { generateId } from "@/utils/generateId";
import { shiftTypeProblem } from "@/lib/setupRules";
import { pool } from "lib/database";

const shiftTypeUpdate = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { typeId } = req.query;

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // read first: a change made while the rest is read then counts as later
      const version = await typeVersion(Number(typeId));
      // get current information
      const [dbInformationList] = await pool.query<RowDataPacket[]>(
        `SELECT
          sc.shift_category,
          sn.core,
          sn.default_checked_in,
          hr.role AS hidden_role,
          sn.off_playa,
          sn.shift_details,
          sn.shift_name
        FROM op_shift_name AS sn
        LEFT JOIN op_shift_category AS sc
        ON sc.shift_category_id=sn.shift_category_id
        LEFT JOIN op_roles AS hr
        ON hr.role_id=sn.hidden_role_id
        WHERE sn.shift_name_id=?`,
        [typeId]
      );
      const [resInformation] = dbInformationList.map(
        ({
          core,
          default_checked_in,
          hidden_role,
          off_playa,
          shift_category,
          shift_details,
          shift_name,
        }: RowDataPacket) => {
          const information: IResShiftTypeInformation = {
            category: { name: shift_category ?? "" },
            details: shift_details,
            hiddenRole: { name: hidden_role ?? "" },
            isCheckInDefault: Boolean(default_checked_in),
            isCore: Boolean(core),
            isOffPlaya: Boolean(off_playa),
            name: shift_name,
          };

          return information;
        }
      );
      // get current positions
      const [dbPositionList] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT
          pt.critical,
          pt.end_time_offset,
          pt.lead,
          pt.position_details,
          pt.position_type_id,
          pt.position,
          pt.start_time_offset,
          r.role,
          sc.shift_category
        FROM op_shift_times AS st
        LEFT JOIN op_shift_time_position AS stp
        ON stp.shift_times_id=st.shift_times_id
        LEFT JOIN op_position_type AS pt
        ON pt.position_type_id=stp.position_type_id
        LEFT JOIN op_roles AS r
        ON r.role_id=pt.role_id
        LEFT JOIN op_shift_category AS sc
        ON sc.shift_category_id=pt.prerequisite_id
        WHERE st.shift_name_id=?
        AND stp.remove_time_position=false
        ORDER BY pt.position COLLATE utf8mb4_general_ci`,
        [typeId]
      );
      const resPositionList = dbPositionList.map(
        ({
          critical,
          end_time_offset,
          lead,
          position,
          position_details,
          position_type_id,
          role,
          shift_category, // of prerequisite
          start_time_offset,
        }) => {
          const resPositionItem: IResShiftTypePositionItem = {
            critical: Boolean(critical),
            details: position_details,
            endTimeOffset: end_time_offset,
            lead: Boolean(lead),
            name: position,
            positionId: position_type_id,
            prerequisite: shift_category ?? "",
            role: role ?? "",
            startTimeOffset: start_time_offset,
          };

          return resPositionItem;
        }
      );
      // get current times and time positions
      const [dbTimeList] = await pool.query<RowDataPacket[]>(
        `SELECT
          d.date,
          pt.position,
          pt.position_type_id,
          st.canceled,
          st.end_time_text,
          st.meal,
          st.notes,
          st.shift_instance,
          st.shift_times_id,
          st.start_time_text,
          stp.position_alias,
          stp.sap_points,
          stp.slots,
          stp.time_position_id
        FROM op_shift_times AS st
        LEFT JOIN op_dates AS d
        ON d.date_id=st.start_date_id
        LEFT JOIN op_shift_time_position AS stp
        ON stp.shift_times_id=st.shift_times_id
        LEFT JOIN op_position_type AS pt
        ON pt.position_type_id=stp.position_type_id
        WHERE st.shift_name_id=?
        AND st.remove_shift_time=false
        AND stp.remove_time_position=false
        ORDER BY
          d.date,
          st.start_time_text,
          pt.position COLLATE utf8mb4_general_ci`,
        [typeId]
      );

      const resTimeMap: { [key: string]: boolean } = {};
      const resTimeList: IResShiftTypeTimeItem[] = [];

      dbTimeList.forEach(
        ({
          canceled,
          date,
          end_time_text,
          meal,
          notes,
          position,
          position_alias,
          position_type_id,
          sap_points,
          shift_instance,
          shift_times_id,
          slots,
          start_time_text,
          time_position_id,
        }) => {
          if (resTimeMap[shift_times_id]) {
            const resTimeFound = resTimeList.find(
              (resTimeItem) => resTimeItem.timeId === shift_times_id
            );

            resTimeFound?.positionList.push({
              alias: position_alias,
              name: position,
              positionId: position_type_id,
              sapPoints: sap_points,
              slots,
              timePositionId: time_position_id,
            });
          } else {
            resTimeMap[shift_times_id] = true;
            resTimeList.push({
              canceled: Boolean(canceled),
              date: date,
              endTime: end_time_text,
              instance: shift_instance,
              meal: meal === "" ? "None" : meal,
              notes: notes ?? "",
              positionList: [
                {
                  alias: position_alias,
                  name: position,
                  positionId: position_type_id,
                  sapPoints: sap_points,
                  slots,
                  timePositionId: time_position_id,
                },
              ],
              startTime: start_time_text,
              timeId: shift_times_id,
            });
          }
        }
      );

      const resShiftTypeCurrent: IResShiftTypeCurrent = {
        information: resInformation,
        positionList: resPositionList,
        timeList: resTimeList,
        version,
      };

      return res.status(200).json(resShiftTypeCurrent);
    }

    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // #852: the shift type form's required fields and limits
      const problem = shiftTypeProblem(JSON.parse(req.body));
      if (problem) {
        return res.status(400).json({ statusCode: 400, message: problem });
      }
      // update shift type
      const {
        information: {
          category: { id: categoryId },
          details,
          hiddenRole,
          isCheckInDefault,
          isCore,
          isOffPlaya,
          name,
        },
        timeList,
      }: IReqShiftTypeItem = JSON.parse(req.body);
      // before any write: a cancel flip needs shift:cancel (#940 R7)
      if (
        !(await canFlipCanceled(
          session,
          isOnPlayaRequest(req.cookies),
          timeList
        ))
      ) {
        return res.status(403).json({
          statusCode: 403,
          message: "You can't cancel or restore this shift here.",
        });
      }
      // #1057: a draft written before someone else's change would undo it
      const stale = await staleDraftProblem(
        `/api/shifts/types/${typeId}`,
        req.body,
        Number(typeId)
      );
      if (stale) {
        return res.status(409).json({ statusCode: 409, message: stale });
      }
      // #852: the form won't let you remove a time, or a position from a time,
      // while volunteers are on it
      const keptTimes = timeList.map(({ timeId }) => timeId);
      const keptSlots = timeList.flatMap(({ positionList }) =>
        positionList.map(({ timePositionId }) => timePositionId)
      );
      const [dropped] = await pool.query<RowDataPacket[]>(
        `SELECT 1
        FROM op_volunteer_shifts AS vs
        JOIN op_shift_time_position AS stp
        ON stp.time_position_id=vs.time_position_id
        AND stp.remove_time_position=false
        JOIN op_shift_times AS st
        ON st.shift_times_id=stp.shift_times_id
        AND st.remove_shift_time=false
        WHERE st.shift_name_id=?
        AND vs.remove_shift=false
        AND (st.shift_times_id NOT IN (?) OR stp.time_position_id NOT IN (?))
        LIMIT 1`,
        // [0]: an empty list is a syntax error, and no row has id 0
        [
          typeId,
          keptTimes.length ? keptTimes : [0],
          keptSlots.length ? keptSlots : [0],
        ]
      );
      if (dropped.length) {
        return res.status(409).json({
          statusCode: 409,
          message:
            "Volunteers are signed up for a time or position you removed. Remove them from it first.",
        });
      }
      let sendNotices: () => Promise<void>;
      try {
        sendNotices = await inTransaction(async (db) => {
          const [[dbTypeBefore]] = await db.query<RowDataPacket[]>(
            `SELECT default_checked_in FROM op_shift_name WHERE shift_name_id=?`,
            [typeId]
          );

          // update information row
          await db.query(
            `UPDATE op_shift_name
            SET
              changed_by = ${actor()}, core=?,
              default_checked_in=?,
              hidden_role_id=?,
              update_shift=true,
              off_playa=?,
              shift_category_id=?,
              shift_details=?,
              shift_name=?
            WHERE shift_name_id=?`,
            [
              isCore,
              isCheckInDefault,
              hiddenRole?.id || null,
              isOffPlaya,
              categoryId,
              toDescriptionHtml(details),
              name,
              typeId,
            ]
          );
          // #840: turning "check in by default" on pre-checks everyone already
          // signed up (Mew 3.7); a lead can uncheck. Only on the off->on edge, so
          // later saves don't undo a lead's uncheck.
          if (
            isCheckInDefault &&
            dbTypeBefore &&
            !dbTypeBefore.default_checked_in
          ) {
            await db.query(
              `UPDATE op_volunteer_shifts vs
              JOIN op_shift_time_position stp
                ON stp.time_position_id=vs.time_position_id
              JOIN op_shift_times st
                ON st.shift_times_id=stp.shift_times_id
              SET vs.changed_by = ${actor()}, vs.changed_device = ${actorDevice()}, vs.checked_in=1
              WHERE st.shift_name_id=?
              AND vs.remove_shift=false
              AND vs.checked_in=0`,
              [typeId]
            );
          }

          // update time rows
          const [dbTimeList] = await db.query<RowDataPacket[]>(
            `SELECT shift_times_id
            FROM op_shift_times
            WHERE shift_name_id=?
            AND remove_shift_time=false`,
            [typeId]
          );
          const timeListUpdate = timeList.filter(({ timeId }) => {
            return dbTimeList.some(
              ({ shift_times_id }) => shift_times_id === timeId
            );
          });
          const timeListAdd = timeList.filter(({ timeId }) => {
            return !dbTimeList.some(
              ({ shift_times_id }) => shift_times_id === timeId
            );
          });
          const timeListRemove = dbTimeList.filter(({ shift_times_id }) => {
            return !timeList.some(({ timeId }) => timeId === shift_times_id);
          });

          // Capture the prior `canceled` state for every row we're about to
          // touch so we can detect the 0→1 transition and notify the
          // assigned volunteers exactly once per cancellation. Done before
          // the UPDATEs fire.
          const wasCanceledMap = new Map<number, boolean>();
          // and the prior start/end, to spot a reschedule (#731)
          const wasTimeMap = new Map<number, { end: string; start: string }>();
          if (timeListUpdate.length > 0) {
            const [priorStates] = await db.query<RowDataPacket[]>(
              `SELECT shift_times_id, canceled, start_time, end_time FROM op_shift_times
               WHERE shift_times_id IN (?)`,
              [timeListUpdate.map(({ timeId }) => timeId)]
            );
            for (const row of priorStates) {
              wasCanceledMap.set(row.shift_times_id, Boolean(row.canceled));
              wasTimeMap.set(row.shift_times_id, {
                end: String(row.end_time).slice(0, 16),
                start: String(row.start_time).slice(0, 16),
              });
            }
          }
          const isMoved = ({
            endTime,
            startTime,
            timeId,
          }: (typeof timeList)[0]) => {
            const was = wasTimeMap.get(timeId);
            // only a full stored datetime (an old bare "HH:mm" row isn't comparable)
            return (
              !!was &&
              /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(was.start) &&
              (was.start !== String(startTime).slice(0, 16) ||
                was.end !== String(endTime).slice(0, 16))
            );
          };

          // Await the UPDATEs so transition detection / notify happens
          // after the writes land (the previous forEach(async) pattern
          // raced the route's response).
          await Promise.all(
            timeListUpdate.map(async (timeItem) => {
              const {
                canceled,
                endTime,
                timeId,
                instance,
                meal,
                notes,
                startTime,
              } = timeItem;
              // Refresh start_date_id / end_date_id alongside the start_time /
              // end_time change — a date edit must update the FK or downstream
              // joins keep pointing at the old date row. See [[fix-handleTimeListAdd]].
              // start_time_text / end_time_text ("HH:mm") must be written too:
              // the Shift Types form GET reads ONLY the _text columns, so
              // skipping them leaves the form's time fields blank/red (#395).
              await db.query<RowDataPacket[]>(
                `UPDATE op_shift_times
                  SET
                    changed_by = ${actor()}, canceled=?,
                    end_date_id=(SELECT date_id FROM op_dates WHERE date = DATE(?) AND delete_date = false LIMIT 1),
                    end_time=?,
                    end_time_text=DATE_FORMAT(?, '%H:%i'),
                    meal=?,
                    notes=?,
                    update_shift_time=true,
                    shift_instance=?,
                    start_date_id=(SELECT date_id FROM op_dates WHERE date = DATE(?) AND delete_date = false LIMIT 1),
                    start_time=?,
                    start_time_text=DATE_FORMAT(?, '%H:%i'),
                    rescheduled_at=IF(?, NOW(), rescheduled_at)
                  WHERE shift_times_id=?`,
                [
                  Boolean(canceled),
                  endTime,
                  endTime,
                  endTime,
                  meal === "None" ? "" : meal,
                  notes,
                  instance,
                  startTime,
                  startTime,
                  startTime,
                  isMoved(timeItem),
                  timeId,
                ]
              );
            })
          );

          // removed times first, so their Instances are free again
          await Promise.all(
            timeListRemove.map(async ({ shift_times_id }) => {
              await db.query<RowDataPacket[]>(
                `UPDATE op_shift_times
                SET
                  changed_by = ${actor()}, add_shift_time=false,
                  remove_shift_time=true,
                  shift_instance=?
                WHERE shift_times_id=?`,
                // use shift times ID for shift instance because shift instance must be unique
                [shift_times_id, shift_times_id]
              );
            })
          );

          // Sequential for-of so each write is awaited before the handler responds
          // (a bare forEach(async ...) returned 200 before the writes landed, so the
          // added shift/position looked missing on refetch — #515). Brand-new shift
          // times are collected here and inserted LAST (see handleTimeListAdd below),
          // AFTER dbTimePositionList is read and the position remove-pass runs — if
          // they were inserted now, their freshly-generated positions would be in
          // dbTimePositionList but not in the request payload, so the remove-pass
          // would immediately delete the position we just added.
          const timeListAddNew: typeof timeListAdd = [];
          for (const timeItem of timeListAdd) {
            const { endTime, instance, meal, notes, startTime } = timeItem;
            const [dbTime] = await db.query<RowDataPacket[]>(
              // only revive a removed time of THIS type; unscoped, it matched
              // (and overwrote) another type's time with the same start/end (#876)
              `SELECT shift_times_id
              FROM op_shift_times
              WHERE shift_name_id=?
              AND end_time=?
              AND start_time=?
              AND remove_shift_time=true
              AND shift_times_id NOT IN (?)
              LIMIT 1`,
              // not one this same save just removed ([0]: none; no row is 0)
              [
                typeId,
                endTime,
                startTime,
                [0, ...timeListRemove.map((t) => t.shift_times_id)],
              ]
            );
            const [dbTimeFirst] = dbTime;

            if (dbTimeFirst) {
              await db.query<RowDataPacket[]>(
                `UPDATE op_shift_times
                SET
                  changed_by = ${actor()}, add_shift_time=true,
                  canceled=?,
                  meal=?,
                  notes=?,
                  remove_shift_time=false,
                  shift_instance=?
                WHERE shift_times_id=?`,
                [
                  Boolean(timeItem.canceled),
                  meal === "None" ? "" : meal,
                  notes,
                  instance,
                  dbTimeFirst.shift_times_id,
                ]
              );
              // from here on it is an existing time, so its positions are added
              timeItem.timeId = dbTimeFirst.shift_times_id;
            } else {
              timeListAddNew.push(timeItem);
            }
          }

          // update time position rows
          const [dbTimePositionList] = await db.query<RowDataPacket[]>(
            `SELECT time_position_id
            FROM op_shift_time_position
            WHERE shift_times_id IN (
              SELECT shift_times_id
              FROM op_shift_times
              WHERE shift_name_id=?
            )`,
            [typeId]
          );
          const timePositionList: {
            alias: string;
            name: string;
            positionId: number;
            sapPoints: number;
            slots: number;
            timeId: number;
            timePositionId: number;
          }[] = [];
          for (let i = 0; i < timeList.length; i += 1) {
            for (let j = 0; j < timeList[i].positionList.length; j += 1) {
              timePositionList.push({
                ...timeList[i].positionList[j],
                timeId: timeList[i].timeId,
              });
            }
          }
          // add new positions that are not associated with a new time
          // new positions that are associated with a new time are added in timeListAdd
          const timePositionListAdd = timePositionList.filter(
            ({ timeId, timePositionId }) => {
              return !(
                // new times (timeId <= 0, a temporary id) add their own positions
                (
                  timeId <= 0 ||
                  dbTimePositionList.some(
                    ({ time_position_id }) => time_position_id === timePositionId
                  )
                )
              );
            }
          );
          const timePositionListUpdate = timePositionList.filter(
            ({ timePositionId }) => {
              return dbTimePositionList.some(
                ({ time_position_id }) => time_position_id === timePositionId
              );
            }
          );
          const timePositionListRemove = dbTimePositionList.filter(
            ({ time_position_id }) => {
              return !timePositionList.some(
                ({ timePositionId }) => timePositionId === time_position_id
              );
            }
          );

          // remove first: what follows may revive one of these rows
          await Promise.all(
            timePositionListRemove.map(
              async ({ time_position_id: timePositionId }) => {
                await db.query<RowDataPacket[]>(
                  `UPDATE op_shift_time_position
                  SET
                    changed_by = ${actor()}, add_time_position=false,
                    remove_time_position=true
                  WHERE time_position_id=?`,
                  [timePositionId]
                );
              }
            )
          );

          await Promise.all(
            timePositionListUpdate.map(
              async ({ alias, sapPoints, slots, timePositionId }) => {
                await db.query<RowDataPacket[]>(
                  `UPDATE op_shift_time_position
                  SET
                    changed_by = ${actor()}, position_alias=?,
                    sap_points=?,
                    slots=?,
                    update_time_position=true
                  WHERE time_position_id=?`,
                  [alias, sapPoints, slots, timePositionId]
                );
              }
            )
          );
          await Promise.all(
            timePositionListAdd.map(
              async ({ alias, positionId, sapPoints, slots, timeId }) => {
                const [dbTimePosition] = await db.query<RowDataPacket[]>(
                  `SELECT time_position_id
                FROM op_shift_time_position
                WHERE shift_times_id=?
                AND position_type_id=?`,
                  [timeId, positionId]
                );
                const [dbTimePositionFirst] = dbTimePosition;

                // if time position exists already
                // then update add_time_position and remove_time_position fields
                if (dbTimePositionFirst) {
                  await db.query<RowDataPacket[]>(
                    `UPDATE op_shift_time_position
                  SET
                    changed_by = ${actor()}, add_time_position=true,
                    position_alias=?,
                    sap_points=?,
                    slots=?,
                    remove_time_position=false
                  WHERE time_position_id=?`,
                    [alias, sapPoints, slots, dbTimePositionFirst.time_position_id]
                  );
                  // else insert them into the table
                } else {
                  const timePositionIdNew = await generateId(
                    `SELECT time_position_id
                  FROM op_shift_time_position
                  WHERE time_position_id=?`,
                    db
                  );

                  await db.query(
                    `INSERT INTO op_shift_time_position (
                    changed_by, add_time_position,
                    position_alias,
                    position_type_id,
                    sap_points,
                    shift_times_id,
                    slots,
                    time_position_id
                  )
                  VALUES (${actor()}, true, ?, ?, ?, ?, ?, ?)`,
                    [alias, positionId, sapPoints, timeId, slots, timePositionIdNew]
                  );
                }
              }
            )
          );
          // Insert brand-new shift times (and their positions) LAST — after the
          // reads and remove-pass above — and await it so the writes are committed
          // before we respond (#515). handleTimeListAdd is itself sequential.
          if (timeListAddNew.length > 0) {
            await handleTimeListAdd(
              { timeList: timeListAddNew, typeId: Number(typeId) },
              db
            );
          }

          return async () => {
            // For each shift_times_id that flipped 0→1 (newly canceled) or
            // 1→0 (un-canceled), fan out the appropriate email per still-
            // assigned volunteer. Best-effort: enqueue failures log and the
            // route still 201s.
            for (const t of timeListUpdate) {
              const wasCanceled = wasCanceledMap.get(t.timeId) ?? false;
              const isCanceled = Boolean(t.canceled);
              if (wasCanceled !== isCanceled) {
                await notifyCancelFlip(pool, t.timeId, isCanceled);
              } else if (isMoved(t) && !isCanceled) {
                const was = wasTimeMap.get(t.timeId)!;
                await notifyRescheduled(
                  pool,
                  t.timeId,
                  `${was.start}–${was.end.slice(11)}`
                );
              }
            }
          };
        });
      } catch (err) {
        if (!isDupEntry(err)) throw err;
        return res
          .status(409)
          .json({ statusCode: 409, message: dupMessage(err) });
      }
      await sendNotices();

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
        `SELECT 1 FROM op_shift_times WHERE shift_name_id=? AND remove_shift_time=false LIMIT 1`,
        [typeId]
      );
      if (dbInUse.length > 0) {
        return res.status(409).json({
          statusCode: 409,
          message: "This shift type still has times. Remove them first.",
        });
      }
      // delete shift type
      await pool.query<RowDataPacket[]>(
        `UPDATE op_shift_name
        SET changed_by = ${actor()}, delete_shift=true
        WHERE shift_name_id=?`,
        [typeId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // default
    // ------------------------------------------------------------
    // send error message
    default: {
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

// Super admin only, like the setup pages' AuthGate (#535, #687).
export default withWriteGuard(shiftTypeUpdate, "superadmin", {
  draft: true,
  permission: "shift_setup:update",
});
