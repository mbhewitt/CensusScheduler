import { RowDataPacket } from "mysql2";
import { Pool } from "mysql2/promise";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IReqReviewValues, IReqSwitchValues } from "@/components/types";
import { UPDATE_TYPE_CHECK_IN, UPDATE_TYPE_REVIEW } from "@/constants";
import { extractActingAsToken } from "@/lib/actingAs";
import { canOnPosition } from "@/lib/permissions";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { enqueueEmail } from "lib/mail";
import {
  lookupActorDisplayName,
  notifyRemoval,
  SHIFT_NOT_PAST_SQL,
  type RemovalCause,
} from "@/components/api/assignmentNotify";
import { actor, actorDevice, actorLabel } from "@/lib/actor";
import { emailText } from "@/lib/emailTemplates";
import { mergeReview } from "@/lib/reviewMerge";

// #313 — when a volunteer (self) or admin removes someone from a
// position with `critical=1`, notify the VC list so they can move on
// refilling. The warning dialog from #308 (which would make the
// volunteer acknowledge the gap before a self-drop) is not built yet,
// so the email no longer claims a warning was shown (#402).
const VC_LIST_EMAIL = "censusvolunteercoordinators@burningman.org";
const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

interface CriticalDropContext extends RowDataPacket {
  critical: number;
  position: string;
  datename: string | null;
  date: string;
  start_time_text: string | null;
  shift_times_id: number;
  playa_name: string | null;
  world_name: string | null;
}

async function notifyCriticalDrop(
  pool: Pool,
  shiftboardId: number,
  timePositionId: number,
  actorShiftboardId: number | null,
  viaPumpkin = false
): Promise<void> {
  const [rows] = await pool.query<CriticalDropContext[]>(
    `SELECT
       pt.critical,
       pt.position,
       d.datename,
       d.date,
       st.start_time_text,
       st.shift_times_id,
       v.playa_name,
       v.world_name
     FROM op_volunteer_shifts vs
     JOIN op_shift_time_position stp
       ON stp.time_position_id = vs.time_position_id
     JOIN op_position_type pt
       ON pt.position_type_id = stp.position_type_id
     JOIN op_shift_times st
       ON st.shift_times_id = stp.shift_times_id
     LEFT JOIN op_dates d
       ON d.date_id = st.start_date_id
     LEFT JOIN op_volunteers v
       ON v.shiftboard_id = vs.shiftboard_id
     WHERE vs.shiftboard_id = ?
       AND vs.time_position_id = ?
       AND ${SHIFT_NOT_PAST_SQL}
     LIMIT 1`,
    [shiftboardId, timePositionId]
  );
  const ctx = rows[0];
  if (!ctx || !ctx.critical) return;

  const dayLabel = ctx.datename ? `${ctx.datename} ${ctx.date}` : ctx.date;
  const timeLabel = ctx.start_time_text ? ` at ${ctx.start_time_text}` : "";
  // The volunteer whose slot is now open — vs.shiftboard_id is the removed
  // person, NOT whoever performed the removal.
  const volunteerLabel = ctx.playa_name
    ? `${ctx.playa_name}${ctx.world_name ? ` "${ctx.world_name}"` : ""}`
    : (ctx.world_name ?? `shiftboard_id ${shiftboardId}`);

  // Distinguish a self-drop from an admin/coordinator removal so the CVC
  // list can tell who is no longer covering the shift AND who took the
  // action. Per Mew (2026-06-08): name the volunteer, not just the actor.
  const isSelfDrop =
    actorShiftboardId == null || actorShiftboardId === shiftboardId;
  const actorName = isSelfDrop
    ? null
    : await lookupActorDisplayName(pool, actorShiftboardId);
  const removedByLabel = isSelfDrop
    ? "themselves (self-drop)"
    : (actorName ?? "an administrator");
  const removedBy = viaPumpkin
    ? `${removedByLabel} (via pumpkin)`
    : removedByLabel;

  const { bodyText, subject } = await emailText(
    pool,
    "email.critical-opening",
    {
      by: removedBy,
      day: dayLabel,
      link: `${APP_BASE_URL}/shifts/${ctx.shift_times_id}/volunteers`,
      position: ctx.position,
      time: timeLabel.trim(),
      volunteer: volunteerLabel,
    }
  );
  await enqueueEmail({
    to: VC_LIST_EMAIL,
    subject,
    bodyText,
    category: "critical-drop",
  });
}

export const shiftVolunteerUpdate = async (
  pool: Pool,
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  // Grants decide (#940): check-in for a shift's leads, VCs/Managers/Admins,
  // anyone signed in on playa inside the check-in window, tablets in the
  // walk-up window;
  // reviews for VCs/Managers/Admins, and a shift's leads for its non-leads.
  // Guarded here (not per-route) so both mounts are covered —
  // /api/volunteers/[shiftboardId]/shifts only checks the URL's id, not the
  // body's shiftboardId being written.
  const {
    shiftboardId: subject,
    timePositionId,
    updateType,
  } = JSON.parse(req.body);
  const permission =
    updateType === UPDATE_TYPE_REVIEW
      ? "reviews:write"
      : "shift_volunteers:check_in";
  if (
    // nobody reviews themselves (#804 hard rule)
    (permission === "reviews:write" &&
      Number(subject) === session.shiftboardId) ||
    !(await canOnPosition(session, permission, {
      onPlaya: isOnPlayaRequest(req.cookies),
      subjectShiftboardId: Number(subject),
      timePositionId: Number(timePositionId),
    }))
  ) {
    return res.status(403).json({
      statusCode: 403,
      message:
        permission === "reviews:write"
          ? "You can't review this person on this shift."
          : "You can't check people in on this shift right now.",
    });
  }

  switch (updateType) {
    // patch - shift volunteer check-in
    case UPDATE_TYPE_CHECK_IN: {
      const { isCheckedIn, shiftboardId, timePositionId }: IReqSwitchValues =
        JSON.parse(req.body);

      await pool.query<RowDataPacket[]>(
        `UPDATE op_volunteer_shifts
        SET
          changed_by = ${actor()}, changed_device = ${actorDevice()}, checked_in=?,
          update_shift=true
        WHERE shiftboard_id=?
        AND time_position_id=?`,
        [isCheckedIn ? 1 : 0, shiftboardId, timePositionId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // patch - shift volunteer review
    case UPDATE_TYPE_REVIEW: {
      const {
        base,
        notes,
        rating,
        shiftboardId,
        timePositionId,
      }: IReqReviewValues = JSON.parse(req.body);
      // #852, the review dialog's rules: a 1–5 rating (or none), short notes
      // (radio buttons may send "4")
      const stars = rating == null ? null : Number(rating);
      const bad = () =>
        res.status(400).json({ statusCode: 400, message: "Bad review" });
      if (
        (stars !== null &&
          !(Number.isInteger(stars) && stars >= 1 && stars <= 5)) ||
        (notes != null && typeof notes !== "string")
      ) {
        return bad();
      }

      // #746: two reviews can arrive together when tablets reconnect
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        const [[current]] = await connection.query<RowDataPacket[]>(
          `SELECT notes, rating FROM op_volunteer_shifts
          WHERE shiftboard_id=? AND time_position_id=? FOR UPDATE`,
          [shiftboardId, timePositionId]
        );
        // short notes; a review two people added to may be re-saved, not grown
        if (
          (notes?.length ?? 0) > Math.max(2000, current?.notes?.length ?? 0)
        ) {
          await connection.rollback();
          return bad();
        }
        const [[writer]] = await connection.query<RowDataPacket[]>(
          `SELECT COALESCE(NULLIF(playa_name, ''), world_name) AS name
          FROM op_volunteers WHERE shiftboard_id=?`,
          [session.shiftboardId]
        );
        const saved = current
          ? mergeReview(
              { notes: current.notes, rating: current.rating },
              base,
              { notes, rating: stars },
              actorLabel(session.shiftboardId, writer?.name ?? null)
            )
          : { notes, rating: stars };
        await connection.query(
          `UPDATE op_volunteer_shifts
          SET
            changed_by = ${actor()}, changed_device = ${actorDevice()}, notes=?,
            rating=?,
            update_shift=true
          WHERE shiftboard_id=?
          AND time_position_id=?`,
          [saved.notes, saved.rating, shiftboardId, timePositionId]
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    default: {
      // send error message
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};
// delete - shift volunteer remove
export const shiftVolunteerRemove = async (
  pool: Pool,
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { shiftboardId, timePositionId } = JSON.parse(req.body);

  // Grants decide (#940): yourself until a day after the shift ends (the
  // self_drop window: skew between the server clock and playa-local times
  // never blocks a legitimate during/just-after drop); a shift's leads, VCs,
  // Managers and Admins anyone, any time. Guarded here (not per-route) so
  // both mounts are covered.
  if (
    !(await canOnPosition(session, "shift_volunteers:remove", {
      onPlaya: isOnPlayaRequest(req.cookies),
      subjectShiftboardId: Number(shiftboardId),
      timePositionId: Number(timePositionId),
    }))
  ) {
    return res.status(403).json({
      statusCode: 403,
      message:
        Number(shiftboardId) === session.shiftboardId
          ? "Past shifts can only be removed by an admin"
          : "Forbidden",
    });
  }
  await pool.query<RowDataPacket[]>(
    `UPDATE op_volunteer_shifts
    SET
      changed_by = ${actor()}, changed_device = ${actorDevice()}, add_shift=false,
      remove_shift=true,
      removed_at=NOW()
    WHERE shiftboard_id=?
    AND time_position_id=?`,
    [shiftboardId, timePositionId]
  );

  const viaPumpkin = Boolean(extractActingAsToken(req.headers.authorization));
  // C-863 A4: failures are reported in warnings[] instead of plain success.
  const warnings: string[] = [];

  // Best-effort notifications. Wrapped so an enqueue failure doesn't
  // bubble up and 500 the remove request — the DB write is the
  // canonical action; the emails are courtesy on top.
  //
  // Two distinct sends from the same trigger:
  //   - notifyCriticalDrop: to the VC list (only when the position
  //     is marked critical) so coordinators can move on refilling (#313)
  //   - notifyRemoval: to the removed volunteer with a CANCEL .ics
  //     that drops the event from their calendar (per Mew 2026-05-29)
  //
  // RemovalCause distinguishes self-drop from admin-remove so the
  // body copy reflects who initiated. The shift-canceled variant is
  // not reachable from this handler — it fires only when the whole
  // shift's `canceled` flag flips, which is its own endpoint.
  try {
    await notifyCriticalDrop(
      pool,
      shiftboardId,
      timePositionId,
      session.shiftboardId,
      viaPumpkin
    );
  } catch (err) {
    warnings.push(
      "Removed, but the critical-opening email could not be queued."
    );
    console.error(
      `[critical-drop] notifyCriticalDrop failed for shiftboard_id=${shiftboardId} time_position_id=${timePositionId}:`,
      err
    );
  }
  try {
    const cause: RemovalCause =
      session.shiftboardId === shiftboardId
        ? { kind: "self" }
        : { kind: "by-other", actorShiftboardId: session.shiftboardId };
    await notifyRemoval(pool, shiftboardId, timePositionId, cause, viaPumpkin);
  } catch (err) {
    warnings.push("Removed, but the removal email could not be queued.");
    console.error(
      `[removal-notify] notifyRemoval failed for shiftboard_id=${shiftboardId} time_position_id=${timePositionId}:`,
      err
    );
  }

  return res.status(200).json({
    statusCode: 200,
    message: "OK",
    warnings,
  });
};
