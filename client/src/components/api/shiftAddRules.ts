import type { RowDataPacket } from "mysql2";
import type { Pool, PoolConnection } from "mysql2/promise";

import {
  CHECK_IN_BEFORE_HOURS,
  CHECK_OUT_AFTER_HOURS,
  ROLE_BEHAVIORAL_STANDARDS_ID,
} from "@/constants";
import { actor, actorDevice } from "@/lib/actor";
import { isAdmin } from "@/lib/authz";
import { canOnPosition } from "@/lib/permissions";
import { hiddenFromSql } from "@/lib/exclusions";
import { EMBARGOED_UNTIL_SQL, PUBLISH_CLOSED_SQL } from "@/lib/shiftRelease";

// The ONE copy of the "can this volunteer take this position" rules (C-863 A2).
// POST /api/shifts/[timeId]/volunteers runs it inside its capacity lock, and
// POST …/volunteers/preflight runs it read-only so the add dialog (and the
// pumpkin gate) can show the same answer before submitting. The dialog keeps
// no rule logic of its own.
//
// Non-admins get blockers; admins get the same findings as warnings and may
// override (the app's admin semantics: Admin or SuperAdmin). A canceled shift
// blocks everyone, and adding someone else off-playa is admin-only.

export interface IShiftAddBlocker {
  code:
    | "admin-only"
    | "canceled"
    | "excluded"
    | "role-required"
    | "full"
    | "time-conflict"
    | "max-per-volunteer"
    | "min-csp"
    | "embargoed"
    | "publish-closed"
    | "started"
    | "behavioral-standards"
    | "not-held"
    | "already-held";
  message: string;
}
export interface IShiftAddCheck {
  notFound: "position" | "volunteer" | null;
  blockers: IShiftAddBlocker[];
  warnings: string[];
  // Check-in state for a new row, from the server clock: not checked in for a
  // future shift, checked in once inside the check-in window or later, or
  // always for a "check in by default" shift type (#840).
  isCheckedIn: boolean;
  playaName: string;
  worldName: string;
  positionName: string;
  shiftTimesId: number;
  // #605 position switch: the position being given up
  replaced: { critical: boolean; positionName: string } | null;
}

type Db = Pool | PoolConnection;

export async function checkShiftAdd(
  db: Db,
  {
    actorShiftboardId,
    isOnPlaya,
    replaceTimePositionId = 0,
    shiftboardId,
    timePositionId,
  }: {
    actorShiftboardId: number;
    isOnPlaya: boolean;
    // #605: they give this position (same shift) up for the new one, so it
    // doesn't count against them, and they must be allowed to drop it
    replaceTimePositionId?: number;
    shiftboardId: number;
    timePositionId: number;
  }
): Promise<IShiftAddCheck> {
  const result: IShiftAddCheck = {
    notFound: null,
    blockers: [],
    warnings: [],
    isCheckedIn: false,
    playaName: "",
    worldName: "",
    positionName: "",
    shiftTimesId: 0,
    replaced: null,
  };
  const actorIsAdmin = await isAdmin(actorShiftboardId);

  // Adding takes a grant (#940: yourself; others for a shift's leads, VCs,
  // Managers, Admins, anyone inside the check-in window). Checked first and
  // alone so nobody else learns anything about someone else's schedule.
  if (
    !(await canOnPosition(
      { shiftboardId: actorShiftboardId },
      "shift_volunteers:add",
      { onPlaya: isOnPlaya, subjectShiftboardId: shiftboardId, timePositionId }
    ))
  ) {
    result.blockers.push({
      code: "admin-only",
      message:
        shiftboardId === actorShiftboardId
          ? "You can't sign up for this shift."
          : "You can't add other people to this shift.",
    });
    return result;
  }

  // Shift times are playa-local; the DB runs in UTC (see the walk-up window).
  const [[position]] = await db.query<RowDataPacket[]>(
    `SELECT
       stp.slots,
       stp.shift_times_id,
       stp.position_type_id,
       st.canceled,
       st.start_time,
       st.end_time,
       sn.default_checked_in,
       pt.max_per_volunteer,
       pt.min_scheduled_csp,
       pt.prerequisite_id,
       COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position,
       r.role AS role_required,
       (SELECT COUNT(*)
        FROM op_volunteer_shifts vs
        JOIN op_volunteers v
          ON v.shiftboard_id = vs.shiftboard_id
          AND v.delete_volunteer = false
        WHERE vs.time_position_id = stp.time_position_id
          AND vs.remove_shift = false
          AND vs.shiftboard_id <> ?) AS filled,
       (r.role_id IS NOT NULL AND NOT EXISTS (
         SELECT 1 FROM op_volunteer_roles vr
         WHERE vr.role_id = r.role_id
           AND vr.shiftboard_id = ?
           AND vr.remove_role = false)) AS missing_role,
       (CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')
         < DATE_SUB(st.start_time, INTERVAL ? HOUR)) AS is_future,
       (CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')
         > DATE_ADD(st.end_time, INTERVAL ? HOUR)) AS is_past,
       EXISTS (SELECT 1 FROM op_volunteer_roles bs
         WHERE bs.shiftboard_id = ? AND bs.role_id = ?
           AND NOT bs.remove_role) AS signed_bs,
       ${hiddenFromSql("?")} AS is_hidden,
       ${EMBARGOED_UNTIL_SQL} AS embargoed_until,
       ${PUBLISH_CLOSED_SQL} AS publish_closed
     FROM op_shift_time_position stp
     JOIN op_shift_times st
       ON st.shift_times_id = stp.shift_times_id
       AND st.remove_shift_time = false
     JOIN op_shift_name sn
       ON sn.shift_name_id = st.shift_name_id
     JOIN op_position_type pt
       ON pt.position_type_id = stp.position_type_id
     LEFT JOIN op_roles r
       ON r.role_id = pt.role_id
     WHERE stp.time_position_id = ?
       AND stp.remove_time_position = false`,
    [
      shiftboardId,
      shiftboardId,
      CHECK_IN_BEFORE_HOURS,
      CHECK_OUT_AFTER_HOURS,
      shiftboardId,
      ROLE_BEHAVIORAL_STANDARDS_ID,
      shiftboardId,
      shiftboardId,
      timePositionId,
    ]
  );
  if (!position) {
    result.notFound = "position";
    return result;
  }
  const [[volunteer]] = await db.query<RowDataPacket[]>(
    `SELECT playa_name, world_name
     FROM op_volunteers
     WHERE delete_volunteer = false
       AND shiftboard_id = ?`,
    [shiftboardId]
  );
  if (!volunteer) {
    result.notFound = "volunteer";
    return result;
  }
  result.isCheckedIn =
    !position.is_future || Boolean(position.default_checked_in);
  result.playaName = volunteer.playa_name ?? "";
  result.worldName = volunteer.world_name ?? "";
  result.positionName = position.position;
  result.shiftTimesId = position.shift_times_id;

  if (position.canceled) {
    result.blockers.push({
      code: "canceled",
      message: "Shift is canceled; cannot add volunteers.",
    });
    return result;
  }

  // #848: hidden from this volunteer by an exclusion role. A hard block, like
  // canceled: an admin can't override it (lift the role instead).
  if (position.is_hidden) {
    result.blockers.push({
      code: "excluded",
      message: "This volunteer is excluded from this shift.",
    });
    return result;
  }

  if (replaceTimePositionId) {
    const [heldList] = await db.query<RowDataPacket[]>(
      `SELECT
         vs.time_position_id,
         vs.checked_in,
         pt.critical,
         COALESCE(NULLIF(stp.position_alias, ''), pt.position) AS position
       FROM op_volunteer_shifts vs
       JOIN op_shift_time_position stp
         ON stp.time_position_id = vs.time_position_id
         AND stp.remove_time_position = false
       JOIN op_position_type pt
         ON pt.position_type_id = stp.position_type_id
       WHERE vs.shiftboard_id = ?
         AND vs.remove_shift = false
         AND stp.shift_times_id = ?
         AND vs.time_position_id IN (?, ?)`,
      [
        shiftboardId,
        position.shift_times_id,
        replaceTimePositionId,
        timePositionId,
      ]
    );
    const held = heldList.find(
      (row) => row.time_position_id === replaceTimePositionId
    );
    // neither of these is an override: there would be nothing to switch
    if (!held) {
      result.blockers.push({
        code: "not-held",
        message: "There is no position on this shift to switch from.",
      });
      return result;
    }
    if (heldList.some((row) => row.time_position_id === timePositionId)) {
      result.blockers.push({
        code: "already-held",
        message: "Already signed up for that position.",
      });
      return result;
    }
    if (
      !(await canOnPosition(
        { shiftboardId: actorShiftboardId },
        "shift_volunteers:remove",
        {
          onPlaya: isOnPlaya,
          subjectShiftboardId: shiftboardId,
          timePositionId: replaceTimePositionId,
        }
      ))
    ) {
      result.blockers.push({
        code: "admin-only",
        message:
          shiftboardId === actorShiftboardId
            ? "Past shifts can only be changed by an admin."
            : "You can't move other people on this shift.",
      });
      return result;
    }
    result.replaced = {
      critical: Boolean(held.critical),
      positionName: held.position,
    };
    // someone already checked in stays checked in
    result.isCheckedIn ||= Boolean(held.checked_in);
  }

  // Findings that block a non-admin and only warn an admin.
  const findings: IShiftAddBlocker[] = [];
  // #852, the roster's timing rule (getCheckInType): before the shift anyone
  // signs up; while it runs only on playa; after it, only someone who adds
  // other people to this shift (its leads, VCs, Managers).
  if (
    !position.is_future &&
    (position.is_past || !isOnPlaya) &&
    !(await canOnPosition(
      { shiftboardId: actorShiftboardId },
      "shift_volunteers:add",
      { onPlaya: isOnPlaya, timePositionId }
    ))
  ) {
    findings.push({
      code: "started",
      message: position.is_past
        ? "This shift is over."
        : "This shift has started; only its leads can add people now.",
    });
  }
  // #852: on playa, signing yourself up needs the Behavioral Standards
  // signed (the app sends you to sign them first)
  if (isOnPlaya && shiftboardId === actorShiftboardId && !position.signed_bs) {
    findings.push({
      code: "behavioral-standards",
      message: "Please sign the Behavioral Standards first.",
    });
  }
  if (position.embargoed_until) {
    findings.push({
      code: "embargoed",
      message: `These shifts open for sign-up on ${String(position.embargoed_until).slice(0, 16)} (Pacific).`,
    });
  }
  if (position.publish_closed) {
    findings.push({
      code: "publish-closed",
      message: "Sign-up for these shifts has closed.",
    });
  }
  if (position.missing_role) {
    findings.push({
      code: "role-required",
      message: `This position requires the ${position.role_required} role.`,
    });
  }
  // The volunteer being added isn't counted, so a re-add isn't blocked.
  if (Number(position.filled) >= Number(position.slots)) {
    findings.push({ code: "full", message: "This position is full." });
  }

  // The volunteer's other active signups (not this slot, not canceled).
  const [otherShiftList] = await db.query<RowDataPacket[]>(
    `SELECT
       stp.position_type_id,
       stp.sap_points,
       st.start_time,
       st.end_time,
       sn.shift_category_id
     FROM op_volunteer_shifts vs
     JOIN op_shift_time_position stp
       ON stp.time_position_id = vs.time_position_id
       AND stp.remove_time_position = false
     JOIN op_shift_times st
       ON st.shift_times_id = stp.shift_times_id
       AND st.remove_shift_time = false
       AND st.canceled = false
     JOIN op_shift_name sn
       ON sn.shift_name_id = st.shift_name_id
     WHERE vs.shiftboard_id = ?
       AND vs.remove_shift = false
       AND vs.time_position_id NOT IN (?, ?)`,
    [shiftboardId, timePositionId, replaceTimePositionId]
  );
  const ms = (t: unknown) => (t ? new Date(t as string).getTime() : NaN);
  const start = ms(position.start_time);
  const end = ms(position.end_time);

  // #424: strict overlap, so back-to-back shifts that only touch are fine.
  const hasOverlap = otherShiftList.some(
    (s) => ms(s.start_time) < end && start < ms(s.end_time)
  );
  if (hasOverlap) {
    findings.push({
      code: "time-conflict",
      message:
        shiftboardId === actorShiftboardId
          ? "This shift overlaps a shift you’re already signed up for — you can’t be in two places at once. Please remove the other shift first if you’d like to take this one."
          : "This shift overlaps another shift this volunteer is signed up for.",
    });
  } else if (
    // Admins have always been warned on the inclusive check (this shift
    // starting exactly when another ends); non-admins aren't blocked by it.
    actorIsAdmin &&
    otherShiftList.some(
      (s) => start >= ms(s.start_time) && start <= ms(s.end_time)
    )
  ) {
    result.warnings.push(
      "This shift starts right as another of this volunteer’s shifts ends."
    );
  }

  // #438: at most max_per_volunteer of this position across all shifts.
  const maxPerVolunteer = position.max_per_volunteer;
  if (maxPerVolunteer != null) {
    const heldCount = otherShiftList.filter(
      (s) => s.position_type_id === position.position_type_id
    ).length;
    if (heldCount >= Number(maxPerVolunteer)) {
      findings.push({
        code: "max-per-volunteer",
        // Self wording is the dialog's existing copy (#438).
        message:
          shiftboardId === actorShiftboardId
            ? `You’re already signed up for the most ${position.position} ${
                Number(maxPerVolunteer) === 1 ? "shift" : "shifts"
              } allowed (${maxPerVolunteer}). Please remove one first if you’d like to change it.`
            : `Already signed up for ${heldCount} ${position.position} ${
                heldCount === 1 ? "shift" : "shifts"
              }; the most allowed is ${maxPerVolunteer}.`,
      });
    }
  }

  // #436: scheduled CSP (summed here, never taken from the client) must meet
  // the position's minimum.
  const minScheduledCsp = position.min_scheduled_csp;
  if (minScheduledCsp != null) {
    const scheduledCsp = otherShiftList.reduce(
      (sum, s) => sum + Number(s.sap_points ?? 0),
      0
    );
    if (scheduledCsp < Number(minScheduledCsp)) {
      findings.push({
        code: "min-csp",
        // Self wording is the dialog's existing copy (#436).
        message:
          shiftboardId === actorShiftboardId
            ? `${position.position} is a thank-you for active volunteers — please sign up for at least one work shift before adding it.`
            : `${position.position} is a thank-you for active volunteers — ${scheduledCsp} CSP scheduled, at least ${minScheduledCsp} needed.`,
      });
    }
  }

  // Training prerequisite: a warning only (as in the dialog), never a block.
  const prerequisiteId = Number(position.prerequisite_id ?? 0);
  if (
    prerequisiteId !== 0 &&
    !otherShiftList.some(
      (s) =>
        Number(s.shift_category_id) === prerequisiteId &&
        ms(s.start_time) < start
    )
  ) {
    result.warnings.push(
      "This shift requires training, and no training before it is on this volunteer’s schedule."
    );
  }

  if (actorIsAdmin) {
    result.warnings.unshift(...findings.map(({ message }) => message));
  } else {
    result.blockers.push(...findings);
  }
  return result;
}

// The drop write, shared by the remove endpoint and a position switch (#605).
export async function deleteSignup(
  db: Db,
  shiftboardId: number,
  timePositionId: number
) {
  await db.query(
    `UPDATE op_volunteer_shifts
    SET
      changed_by = ${actor()}, changed_device = ${actorDevice()}, add_shift=false,
      remove_shift=true,
      removed_at=NOW()
    WHERE shiftboard_id=?
    AND time_position_id=?`,
    [shiftboardId, timePositionId]
  );
}

// The signup write, shared by the add endpoint and lead-round publish (#760).
// A re-add flips the old row back on; otherwise insert.
export async function insertSignup(
  db: Db,
  shiftboardId: number,
  timePositionId: number,
  isCheckedIn: boolean
) {
  await db.query(
    `INSERT INTO op_volunteer_shifts (
      add_shift,
      changed_by,
      changed_device,
      signed_up_at,
      checked_in,
      shiftboard_id,
      time_position_id
    )
    VALUES (true, ${actor()}, ${actorDevice()}, NOW(), ?, ?, ?)
    ON DUPLICATE KEY UPDATE
      changed_by=VALUES(changed_by),
      changed_device=VALUES(changed_device),
      checked_in=VALUES(checked_in),
      add_shift=true,
      remove_shift=false,
      removed_at=NULL,
      signed_up_at=NOW()`,
    [isCheckedIn, shiftboardId, timePositionId]
  );
}
