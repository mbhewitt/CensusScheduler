import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";

import { emailText } from "@/lib/emailTemplates";
import { htmlToText } from "@/utils/richText";
import { enqueueEmail } from "lib/mail";

// #309 — when a volunteer is assigned to a shift (admin or self),
// email them with the details + an .ics so the event lands in their
// calendar. UID is deterministic so re-assigns update rather than
// duplicate. Best-effort: a failure here doesn't fail the POST.
//
// Body shape approved by Mew 2026-05-31 — see the per-shift sample
// rendered in the chat: shift_name + position headline, day/time,
// Census Shift Points, critical callout when applicable, then the
// rich-text sections (shift_details, position_details, shift notes,
// meal) — each section is dropped if its column is empty.
//
// Actor attribution: if the action was performed by someone other
// than the volunteer themselves, the opener calls that out so the
// volunteer knows who scheduled / unscheduled them.

export const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";
const CALENDAR_TZID = "America/Los_Angeles";

interface ShiftContext extends RowDataPacket {
  position: string;
  position_details: string | null;
  critical: number;
  shift_name: string;
  shift_details: string | null;
  shift_notes: string | null;
  meal: string | null;
  sap_points: number | null;
  datename: string | null;
  date: string;
  start_time: string | null;
  start_time_text: string | null;
  end_time: string | null;
  end_time_text: string | null;
  email: string | null;
  playa_name: string | null;
  world_name: string | null;
}

// Mew 2026-10-01 (#768): changes to a shift whose date has passed (recording
// meeting attendance after the fact, cleanup) email nobody. Every assignment,
// removal, cancel and restore notice reads its context through a query with
// this clause, so a past shift returns no row and nothing is sent.
// op_dates.date is playa-local; the DB clock is UTC.
export const SHIFT_NOT_PAST_SQL = `(d.date IS NULL OR d.date >= DATE(CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')))`;

const SHIFT_CONTEXT_QUERY = `
  SELECT
    pt.position,
    pt.position_details,
    pt.critical,
    sn.shift_name,
    sn.shift_details,
    st.notes AS shift_notes,
    st.meal,
    stp.sap_points,
    d.datename,
    d.date,
    st.start_time,
    st.start_time_text,
    st.end_time,
    st.end_time_text,
    v.email,
    v.playa_name,
    v.world_name
  FROM op_volunteer_shifts vs
  JOIN op_shift_time_position stp
    ON stp.time_position_id = vs.time_position_id
  JOIN op_position_type pt
    ON pt.position_type_id = stp.position_type_id
  JOIN op_shift_times st
    ON st.shift_times_id = stp.shift_times_id
  JOIN op_shift_name sn
    ON sn.shift_name_id = st.shift_name_id
  LEFT JOIN op_dates d
    ON d.date_id = st.start_date_id
  LEFT JOIN op_volunteers v
    ON v.shiftboard_id = vs.shiftboard_id
    AND v.delete_volunteer = false -- no email (null is skipped)
  WHERE vs.shiftboard_id = ?
    AND vs.time_position_id = ?
    AND ${SHIFT_NOT_PAST_SQL}
  LIMIT 1
`;

// HHMMSS string extracted from `op_shift_times.start_time` / `end_time`.
// Those columns are varchar(32) and in practice hold either a bare
// `HH:MM` (`start_time_text`-shaped) or a full datetime like
// `2026-08-28 11:00`. The unanchored regex grabs the first HH:MM[:SS]
// it finds, which is the time component in either form. Returns null
// only when there's no time substring at all.
//
// We intentionally don't import a TZ lib — the values stored in the
// DB are already wall-clock America/Los_Angeles per the dump
// convention, and we emit them with TZID=America/Los_Angeles.
function timeToIcs(t: string | null): string | null {
  if (!t) return null;
  const m = t.match(/(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return `${m[1]}${m[2]}${m[3] ?? "00"}`;
}

function dateToIcs(d: string | null): string | null {
  if (!d) return null;
  return d.replace(/-/g, "");
}

function nowUtcStamp(): string {
  const n = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return (
    `${n.getUTCFullYear()}${p(n.getUTCMonth() + 1)}${p(n.getUTCDate())}` +
    `T${p(n.getUTCHours())}${p(n.getUTCMinutes())}${p(n.getUTCSeconds())}Z`
  );
}

function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let i = 0;
  while (i < line.length) {
    parts.push((i === 0 ? "" : " ") + line.slice(i, i + 74));
    i += 74;
  }
  return parts.join("\r\n");
}

function buildIcs(args: {
  uid: string;
  summary: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  method: "PUBLISH" | "CANCEL";
  sequence?: number;
  offPlaya?: boolean;
}): string {
  const escape = (s: string) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  const status = args.method === "CANCEL" ? "CANCELLED" : "CONFIRMED";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Census Scheduler//Census Shift//EN",
    `METHOD:${args.method}`,
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${args.uid}`,
    `SEQUENCE:${args.sequence ?? (args.method === "CANCEL" ? 1 : 0)}`,
    `DTSTAMP:${nowUtcStamp()}`,
    `DTSTART;TZID=${CALENDAR_TZID}:${args.date}T${args.startTime}`,
    // an overnight shift ends the next day
    `DTEND;TZID=${CALENDAR_TZID}:${args.endTime > args.startTime ? args.date : dayAfter(args.date)}T${args.endTime}`,
    `SUMMARY:${escape(args.summary)}`,
    `DESCRIPTION:${escape(args.description)}`,
    // Commas need RFC 5545 \, escape inside LOCATION text values.
    ...(args.offPlaya
      ? []
      : ["LOCATION:Census Lab\\, 6:30 & A\\, Black Rock City"]),
    `STATUS:${status}`,
    "TRANSP:OPAQUE",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n");
}

const dayAfter = (yyyymmdd: string) =>
  new Date(
    Date.UTC(
      Number(yyyymmdd.slice(0, 4)),
      Number(yyyymmdd.slice(4, 6)) - 1,
      Number(yyyymmdd.slice(6)) + 1
    )
  )
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "");

function shiftIcsUid(
  shiftboardId: number,
  timePositionId: number | string
): string {
  return `census-shift-${timePositionId}-${shiftboardId}@volunteers.census.burningman.org`;
}

// #798: every shift of one volunteer as one calendar, for a subscription.
// Same event ids as the emailed invites, so a calendar doesn't show both.
export function buildIcsFeed(
  shiftboardId: number,
  shifts: RowDataPacket[]
): string {
  const events = shifts.map((s) => {
    const ics = buildIcs({
      uid: shiftIcsUid(shiftboardId, s.time_position_id),
      summary: `Census: ${s.position}`,
      description: `${s.shift_name}\n${APP_BASE_URL}/`,
      date: dateToIcs(s.start_time.slice(0, 10))!,
      startTime: timeToIcs(s.start_time)!,
      endTime: timeToIcs(s.end_time)!,
      method: s.canceled ? "CANCEL" : "PUBLISH",
      offPlaya: Boolean(s.off_playa),
    });
    return ics.slice(
      ics.indexOf("BEGIN:VEVENT"),
      ics.indexOf("END:VCALENDAR")
    );
  });
  const head = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Census Scheduler//Census Shift//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Census shifts",
    "",
  ].join("\r\n");
  return `${head}${events.join("")}END:VCALENDAR`;
}

export async function lookupActorDisplayName(
  pool: Pool,
  actorShiftboardId: number | null
): Promise<string | null> {
  if (!actorShiftboardId) return null;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT playa_name, world_name FROM op_volunteers WHERE shiftboard_id = ? LIMIT 1`,
    [actorShiftboardId]
  );
  const r = rows[0];
  if (!r) return null;
  const name: string | null =
    (typeof r.playa_name === "string" && r.playa_name.trim()) ||
    (typeof r.world_name === "string" && r.world_name.trim()) ||
    null;
  return name;
}

function notBlank(s: string | null | undefined): s is string {
  return typeof s === "string" && s.trim().length > 0;
}

// Renders the shared "what's the shift" body section used by both
// assignment and removal emails. Empty source columns are dropped
// entirely rather than rendering as bare labels.
function renderShiftBody(
  ctx: ShiftContext,
  dayLabel: string,
  timeLabel: string | null
): string {
  const lines: string[] = [];
  lines.push(`  📌 ${ctx.shift_name}: ${ctx.position}`);
  lines.push(`  ${dayLabel}${timeLabel ? ` • ${timeLabel}` : ""}`);
  if (ctx.sap_points != null) {
    lines.push(`  Census Shift Points: ${ctx.sap_points}`);
  }
  if (ctx.critical) {
    lines.push(
      `  **This is a critical position** — many other volunteers depend on you being there.`
    );
  }
  if (notBlank(ctx.shift_details)) {
    lines.push(
      "",
      "About this shift type:",
      `  ${htmlToText(ctx.shift_details)}`
    );
  }
  if (notBlank(ctx.position_details)) {
    lines.push(
      "",
      "About this position:",
      `  ${htmlToText(ctx.position_details)}`
    );
  }
  if (notBlank(ctx.shift_notes)) {
    lines.push("", "Shift notes:", `  ${htmlToText(ctx.shift_notes)}`);
  }
  if (notBlank(ctx.meal)) {
    lines.push("", `Meal: ${ctx.meal.trim()}`);
  }
  // Same for every shift — per Mew 2026-05-31. Appears in the email
  // body and (via DESCRIPTION mirroring the body) in the .ics too.
  lines.push(
    "",
    "Location: All Census shifts start and end at Census Lab at 6:30 & A."
  );
  return lines.join("\n");
}

function nameFor(ctx: ShiftContext): string {
  if (notBlank(ctx.playa_name)) return ctx.playa_name.trim();
  if (notBlank(ctx.world_name)) return ctx.world_name.trim();
  return "";
}

function timeLabelFor(ctx: ShiftContext): string | null {
  const start = ctx.start_time_text ?? ctx.start_time ?? "";
  const end = ctx.end_time_text ?? ctx.end_time ?? "";
  if (!start && !end) return null;
  return `${start}${end ? ` – ${end}` : ""}`;
}

export async function notifyAssignment(
  pool: Pool,
  shiftboardId: number,
  timePositionId: number | string,
  actorShiftboardId: number | null = null,
  // C-863 A4: the add came through the pumpkin ops bot.
  viaPumpkin = false
): Promise<void> {
  const [rows] = await pool.query<ShiftContext[]>(SHIFT_CONTEXT_QUERY, [
    shiftboardId,
    timePositionId,
  ]);
  const ctx = rows[0];
  if (!ctx) return;
  if (!ctx.email) {
    console.warn(
      `[assign-notify] skip: shiftboard_id=${shiftboardId} time_position_id=${timePositionId} — no email on file`
    );
    return;
  }

  const dayLabel = ctx.datename ? `${ctx.datename} ${ctx.date}` : ctx.date;
  const timeLabel = timeLabelFor(ctx);
  const isSelfAction =
    actorShiftboardId == null || actorShiftboardId === shiftboardId;
  const actorName = isSelfAction
    ? null
    : await lookupActorDisplayName(pool, actorShiftboardId);

  const shift = renderShiftBody(ctx, dayLabel, timeLabel);
  const name = nameFor(ctx);
  const link = `${APP_BASE_URL}/`;
  const subjectVars = { day: dayLabel, position: ctx.position };
  const { bodyText, subject } = isSelfAction
    ? await emailText(pool, "email.assignment.self", {
        ...subjectVars,
        link,
        name,
        shift,
        via: viaPumpkin ? " (added via pumpkin at your request)" : "",
      })
    : await emailText(pool, "email.assignment.by-other", {
        ...subjectVars,
        by: `${viaPumpkin ? "via pumpkin for" : "by"} ${actorName ?? "an administrator"}`,
        link,
        name,
        shift,
      });

  const icsDate = dateToIcs(ctx.date);
  const icsStart = timeToIcs(ctx.start_time);
  const icsEnd = timeToIcs(ctx.end_time);
  const icsContent =
    icsDate && icsStart && icsEnd
      ? buildIcs({
          uid: shiftIcsUid(shiftboardId, timePositionId),
          summary: `Census: ${ctx.position}`,
          description: bodyText,
          date: icsDate,
          startTime: icsStart,
          endTime: icsEnd,
          method: "PUBLISH",
        })
      : null;

  await enqueueEmail({
    to: ctx.email,
    recipientShiftboardId: shiftboardId,
    subject,
    bodyText,
    ics: icsContent
      ? {
          filename: `census-${ctx.position.replace(/\s+/g, "-").toLowerCase()}.ics`,
          content: Buffer.from(icsContent, "utf8"),
        }
      : undefined,
    category: "assignment",
  });
}

// #760: a published lead round sends each person ONE email listing all their
// new shifts, with one .ics holding every event.
export async function notifyRoundAssignments(
  pool: Pool,
  shiftboardId: number,
  timePositionIds: number[]
): Promise<void> {
  const blocks: { ctx: ShiftContext; id: number; text: string }[] = [];
  for (const id of timePositionIds) {
    const [[ctx]] = await pool.query<ShiftContext[]>(SHIFT_CONTEXT_QUERY, [
      shiftboardId,
      id,
    ]);
    if (!ctx) continue; // past, or gone
    const dayLabel = ctx.datename ? `${ctx.datename} ${ctx.date}` : ctx.date;
    blocks.push({
      ctx,
      id,
      text: renderShiftBody(ctx, dayLabel, timeLabelFor(ctx)),
    });
  }
  const first = blocks[0]?.ctx;
  if (!first?.email) return;
  const { bodyText, subject } = await emailText(pool, "email.lead-round", {
    count: String(blocks.length),
    link: `${APP_BASE_URL}/`,
    name: nameFor(first),
    shifts: blocks.map((b) => b.text).join("\n\n— — —\n\n"),
  });
  const events = blocks.flatMap(({ ctx, id, text }) => {
    const date = dateToIcs(ctx.date);
    const startTime = timeToIcs(ctx.start_time);
    const endTime = timeToIcs(ctx.end_time);
    if (!date || !startTime || !endTime) return [];
    const ics = buildIcs({
      uid: shiftIcsUid(shiftboardId, id),
      summary: `Census: ${ctx.position}`,
      description: text,
      date,
      startTime,
      endTime,
      method: "PUBLISH",
    });
    return [
      ics.slice(ics.indexOf("BEGIN:VEVENT"), ics.indexOf("END:VCALENDAR")),
    ];
  });
  const head =
    "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Census Scheduler//Census Shift//EN\r\nMETHOD:PUBLISH\r\nCALSCALE:GREGORIAN\r\n";
  await enqueueEmail({
    to: first.email,
    recipientShiftboardId: shiftboardId,
    subject,
    bodyText,
    ics: events.length
      ? {
          filename: "census-lead-shifts.ics",
          content: Buffer.from(
            `${head}${events.join("")}END:VCALENDAR`,
            "utf8"
          ),
        }
      : undefined,
    category: "assignment",
  });
}

// Three distinct removal contexts (see Mew 2026-05-31):
//   - self            — the volunteer themselves dropped the shift
//   - by-other        — an admin / coordinator removed them
//   - shift-canceled  — the whole shift was canceled (Update Time
//                       dialog flips canceled=1); the volunteer didn't
//                       lose just their slot, the slot stopped existing
export type RemovalCause =
  | { kind: "self" }
  | { kind: "by-other"; actorShiftboardId: number | null }
  | { kind: "shift-canceled" };

// Sends a removal email + a CANCEL .ics with the same UID as the
// original assignment, so the volunteer's calendar matches the
// cancellation to the prior event and drops it cleanly.
export async function notifyRemoval(
  pool: Pool,
  shiftboardId: number,
  timePositionId: number | string,
  cause: RemovalCause,
  // C-863 A4: the removal came through the pumpkin ops bot.
  viaPumpkin = false
): Promise<void> {
  const [rows] = await pool.query<ShiftContext[]>(SHIFT_CONTEXT_QUERY, [
    shiftboardId,
    timePositionId,
  ]);
  const ctx = rows[0];
  if (!ctx) return;
  if (!ctx.email) {
    console.warn(
      `[assign-notify] cancel skip: shiftboard_id=${shiftboardId} time_position_id=${timePositionId} — no email on file`
    );
    return;
  }

  const dayLabel = ctx.datename ? `${ctx.datename} ${ctx.date}` : ctx.date;
  const timeLabel = timeLabelFor(ctx);

  const shift = renderShiftBody(ctx, dayLabel, timeLabel);
  const name = nameFor(ctx);
  const link = `${APP_BASE_URL}/`;
  const vars = {
    day: dayLabel,
    link,
    name,
    position: ctx.position,
    shift,
    shiftName: ctx.shift_name,
  };
  let email: { bodyText: string; subject: string };
  if (cause.kind === "self") {
    email = await emailText(pool, "email.removal.self", {
      ...vars,
      via: viaPumpkin ? " (via pumpkin)" : "",
    });
  } else if (cause.kind === "shift-canceled") {
    email = await emailText(pool, "email.shift-canceled", vars);
  } else {
    const actorName = await lookupActorDisplayName(
      pool,
      cause.actorShiftboardId
    );
    email = await emailText(pool, "email.removal.by-other", {
      ...vars,
      by: `${viaPumpkin ? "via pumpkin for" : "by"} ${actorName ?? "an administrator"}`,
    });
  }
  const { bodyText, subject } = email;

  const icsDate = dateToIcs(ctx.date);
  const icsStart = timeToIcs(ctx.start_time);
  const icsEnd = timeToIcs(ctx.end_time);
  const icsContent =
    icsDate && icsStart && icsEnd
      ? buildIcs({
          uid: shiftIcsUid(shiftboardId, timePositionId),
          summary: `Census: ${ctx.position}`,
          description: bodyText,
          date: icsDate,
          startTime: icsStart,
          endTime: icsEnd,
          method: "CANCEL",
        })
      : null;

  await enqueueEmail({
    to: ctx.email,
    recipientShiftboardId: shiftboardId,
    subject,
    bodyText,
    ics: icsContent
      ? {
          filename: `census-${ctx.position.replace(/\s+/g, "-").toLowerCase()}-cancel.ics`,
          content: Buffer.from(icsContent, "utf8"),
        }
      : undefined,
    category: cause.kind === "shift-canceled" ? "shift-canceled" : "removal",
  });
}

// Fires when a whole shift's `canceled` flag flips 1→0 (the user
// unchecked the Cancel checkbox in the Update Time dialog and saved).
// Sends every still-assigned volunteer a "your shift is back on"
// email + a PUBLISH .ics with SEQUENCE bumped above the prior
// CANCEL's SEQUENCE so calendar clients re-add the event in place.
// Per Mew 2026-05-31.
//
// SEQUENCE note: buildIcs defaults are PUBLISH=0 / CANCEL=1. We
// pass `sequence: 2` here so the restoration overrides the most
// recent CANCEL. Repeated cancel→restore cycles would need
// further bumps; out of scope until/unless that becomes a real
// workflow (in practice an un-cancel is the end of the story).
//
// With `before` (the old day/time) it's the reschedule notice instead (#731,
// Mew 2026-09-05): new time + updated invite, free to drop without penalty.
export async function notifyRestoration(
  pool: Pool,
  shiftboardId: number,
  timePositionId: number | string,
  before?: string
): Promise<void> {
  const [rows] = await pool.query<ShiftContext[]>(SHIFT_CONTEXT_QUERY, [
    shiftboardId,
    timePositionId,
  ]);
  const ctx = rows[0];
  if (!ctx) return;
  if (!ctx.email) {
    console.warn(
      `[restore-notify] skip: shiftboard_id=${shiftboardId} time_position_id=${timePositionId} — no email on file`
    );
    return;
  }

  const dayLabel = ctx.datename ? `${ctx.datename} ${ctx.date}` : ctx.date;
  const timeLabel = timeLabelFor(ctx);

  const { bodyText, subject } = await emailText(
    pool,
    before ? "email.shift-rescheduled" : "email.shift-restored",
    {
      before: before ?? "",
      day: dayLabel,
      link: `${APP_BASE_URL}/`,
      name: nameFor(ctx),
      shift: renderShiftBody(ctx, dayLabel, timeLabel),
      shiftName: ctx.shift_name,
      time: timeLabel ?? "",
    }
  );

  const icsDate = dateToIcs(ctx.date);
  const icsStart = timeToIcs(ctx.start_time);
  const icsEnd = timeToIcs(ctx.end_time);
  const icsContent =
    icsDate && icsStart && icsEnd
      ? buildIcs({
          uid: shiftIcsUid(shiftboardId, timePositionId),
          summary: `Census: ${ctx.position}`,
          description: bodyText,
          date: icsDate,
          startTime: icsStart,
          endTime: icsEnd,
          method: "PUBLISH",
          // ponytail: fixed bump; a second reschedule reuses 3, which most
          // clients still apply (they match on UID + DTSTAMP)
          sequence: before ? 3 : 2,
        })
      : null;

  await enqueueEmail({
    to: ctx.email,
    recipientShiftboardId: shiftboardId,
    subject,
    bodyText,
    ics: icsContent
      ? {
          filename: `census-${ctx.position.replace(/\s+/g, "-").toLowerCase()}-${before ? "moved" : "restored"}.ics`,
          content: Buffer.from(icsContent, "utf8"),
        }
      : undefined,
    category: before ? "shift-rescheduled" : "shift-restored",
  });
}

// A shift time flipped canceled (true) or back (false): email every volunteer
// still on it. Shared by the shift-type form save and the single-time PATCH
// (/api/shifts/types/[typeId]/times/[timeId]). Best-effort: enqueue failures
// log and the caller still succeeds. Past shifts send nothing
// (SHIFT_NOT_PAST_SQL).
export async function notifyCancelFlip(
  pool: Pool,
  timeId: number,
  isCanceled: boolean
): Promise<void> {
  await eachOnShift(
    pool,
    timeId,
    isCanceled ? "shift-canceled" : "shift-restored",
    (v) =>
      isCanceled
        ? notifyRemoval(pool, v.shiftboard_id, v.time_position_id, {
            kind: "shift-canceled",
          })
        : notifyRestoration(pool, v.shiftboard_id, v.time_position_id)
  );
}

// A shift time's date or start/end changed (#731): email everyone on it the
// new time (`before` = the old one) with an updated calendar invite.
export async function notifyRescheduled(
  pool: Pool,
  timeId: number,
  before: string
): Promise<void> {
  await eachOnShift(pool, timeId, "shift-rescheduled", (v) =>
    notifyRestoration(pool, v.shiftboard_id, v.time_position_id, before)
  );
}

async function eachOnShift(
  pool: Pool,
  timeId: number,
  tag: string,
  send: (v: RowDataPacket) => Promise<void>
): Promise<void> {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT DISTINCT vs.shiftboard_id, vs.time_position_id
       FROM op_volunteer_shifts vs
       JOIN op_shift_time_position stp
         ON stp.time_position_id = vs.time_position_id
       WHERE stp.shift_times_id = ?
         AND vs.remove_shift = false`,
      [timeId]
    );
    for (const v of rows) {
      try {
        await send(v);
      } catch (err) {
        console.error(
          `[${tag}-notify] enqueue failed for shiftboard_id=${v.shiftboard_id} time_position_id=${v.time_position_id}:`,
          err
        );
      }
    }
  } catch (err) {
    console.error(
      `[${tag}-notify] fan-out failed for shift_times_id=${timeId}:`,
      err
    );
  }
}
