import dayjs from "dayjs";
import type { RowDataPacket } from "mysql2";

import { actorLabel } from "@/lib/actor";
import { pool } from "lib/database";

// #1057 item 1, #1062 item 1: a draft of a shift type or a form holds the whole
// thing as the editor had it, so publishing it after someone else's change puts
// the old values back. The row history says what changed since, and who.

const TYPE_ROWS = `FROM op_shift_name FOR SYSTEM_TIME ALL AS t
  WHERE t.shift_name_id = ?`;
const TIME_ROWS = `FROM op_shift_times FOR SYSTEM_TIME ALL AS t
  WHERE t.shift_name_id = ?`;
const SLOT_ROWS = `FROM op_shift_time_position FOR SYSTEM_TIME ALL AS t
  WHERE t.shift_times_id IN
    (SELECT shift_times_id FROM op_shift_times WHERE shift_name_id = ?)`;

const FORM_ROWS = `FROM op_forms FOR SYSTEM_TIME ALL AS t
  WHERE t.form_id = ?`;

// column: [screen label, show the values]
type Fields = Record<string, [string, boolean]>;
const TYPE_FIELDS: Fields = {
  shift_name: ["Name", true],
  shift_category_id: ["Category", false],
  core: ["Core", false],
  off_playa: ["Off-playa", false],
  default_checked_in: ["Check in by default", false],
  hidden_role_id: ["Hidden role", false],
  shift_details: ["Details", false],
};
const TIME_FIELDS: Fields = {
  start_time: ["Start", true],
  end_time: ["End", true],
  canceled: ["canceled", false],
  meal: ["Meal", false],
  notes: ["Notes", false],
  shift_instance: ["Instance", true],
  remove_shift_time: ["removed", false],
};
const SLOT_FIELDS: Fields = {
  slots: ["Slots", true],
  sap_points: ["CSP", true],
  position_alias: ["Alias", false],
  remove_time_position: ["removed", false],
};
const FORM_FIELDS: Fields = {
  title: ["Title", true],
  intro: ["Introduction", false],
  questions: ["Questions", false],
  decisions: ["Decisions", false],
  status: ["Status", true],
  opens_at: ["Opens", true],
  closes_at: ["Closes", true],
  invite_role_ids: ["Only for roles", false],
  hidden_role_ids: ["Hidden from roles", false],
  results_role_ids: ["Who sees results", false],
};
// yes/no columns: unset and 0 are the same thing
const FLAGS = new Set([
  "canceled",
  "core",
  "default_checked_in",
  "off_playa",
  "remove_shift_time",
  "remove_time_position",
]);
const value = (column: string, row: RowDataPacket) =>
  FLAGS.has(column) ? String(Boolean(row[column])) : String(row[column] ?? "");

const versions = async (
  from: string,
  id: string,
  fields: Fields,
  rowId: number
) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT t.${id} AS id, t.changed_by, UNIX_TIMESTAMP(t.ROW_START) AS changed_at,
       ${Object.keys(fields)
         .map((column) => `t.${column}`)
         .join(", ")}
     ${from} ORDER BY t.ROW_START, t.ROW_END`,
    [rowId]
  );
  const byId = new Map<number, RowDataPacket[]>();
  for (const row of rows) {
    byId.set(row.id, [...(byId.get(row.id) ?? []), row]);
  }
  return byId;
};

// net differences between each row as of `since` and now, with who made them
const differences = (
  byId: Map<number, RowDataPacket[]>,
  fields: Fields,
  since: number
) => {
  const out: { by: number; id: number; what: string }[] = [];
  const removed = Object.keys(fields).find((c) => c.startsWith("remove_"));
  const gone = (row: RowDataPacket) => !!removed && Boolean(row[removed]);
  for (const [id, history] of byId) {
    const then = history
      .filter((row) => Number(row.changed_at) <= since)
      .at(-1);
    const now = history.at(-1)!;
    if (!then) {
      if (!gone(now)) {
        out.push({ by: history[0].changed_by, id, what: "added" });
      }
      continue;
    }
    if (gone(then) && gone(now)) continue;
    // removing a time renames its Instance to the row id, so a removal (or a
    // return) is all there is to say
    const columns =
      gone(then) === gone(now) ? Object.keys(fields) : [removed as string];
    for (const column of columns) {
      const [label, showValues] = fields[column];
      const [was, is] = [value(column, then), value(column, now)];
      if (was === is) continue;
      // whoever made it what it is now, not whoever saved the row last
      let i = history.length - 1;
      while (i > 0 && value(column, history[i - 1]) === is) i -= 1;
      let what = `${label} changed`;
      if (column === "canceled") what = is === "true" ? label : "restored";
      else if (column.startsWith("remove_")) {
        what = is === "true" ? label : "added back";
      } else if (showValues) what = `${label} ${was} to ${is}`;
      out.push({ by: history[i].changed_by, id, what });
    }
  }
  return out;
};

// When the type (or one of its times or slots) last changed. The edit form
// sends it back as `basedOn`, so a draft knows what it was written against.
export const typeVersion = async (typeId: number): Promise<string> => {
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT CAST(MAX(changed_at) AS CHAR) AS version FROM (
       SELECT UNIX_TIMESTAMP(ROW_START) AS changed_at FROM op_shift_name
       WHERE shift_name_id = ?
       UNION ALL
       SELECT UNIX_TIMESTAMP(ROW_START) FROM op_shift_times
       WHERE shift_name_id = ?
       UNION ALL
       SELECT UNIX_TIMESTAMP(p.ROW_START) FROM op_shift_time_position p
       JOIN op_shift_times t ON t.shift_times_id = p.shift_times_id
       WHERE t.shift_name_id = ?
     ) AS v`,
    [typeId, typeId, typeId]
  );
  return row.version ?? "";
};

// what the publish was written against: its own `basedOn`, else the save time
// of the waiting draft it came from; 0 = neither. A direct publish with neither
// (Pumpkin) carries only what it means to change and isn't checked.
const writtenAgainst = async (path: string, body: string) => {
  const since = Number(JSON.parse(body || "{}").basedOn);
  if (since) return since;
  // ponytail: saved_at is whole seconds, so a change in the same second as the
  // save is missed; DATETIME(6) would close that
  const [[draft]] = await pool.query<RowDataPacket[]>(
    `SELECT UNIX_TIMESTAMP(saved_at) + 1 AS since FROM op_drafts
     WHERE path = ? AND method = 'PATCH' AND after_json = ? LIMIT 1`,
    [path, body]
  );
  return Number(draft?.since ?? 0);
};

const refusal = async (
  changes: { by: number; what: string; where: string }[]
) => {
  if (!changes.length) return null;
  const [people] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id, playa_name FROM op_volunteers
     WHERE shiftboard_id IN (?)`,
    [[0, ...changes.map((c) => c.by ?? 0)]]
  );
  const nameOf = new Map(people.map((p) => [p.shiftboard_id, p.playa_name]));
  const shown = changes
    .slice(0, 6)
    .map(
      (c) =>
        `${c.where}: ${c.what} (by ${actorLabel(c.by, nameOf.get(c.by) ?? null)})`
    );
  if (changes.length > shown.length) {
    shown.push(`and ${changes.length - shown.length} more`);
  }
  return `Not published: this draft is older than changes made since. ${shown.join("; ")}. Discard it and make your edit again.`;
};

export const staleFormProblem = async (
  path: string,
  body: string,
  formId: number
): Promise<string | null> => {
  const since = await writtenAgainst(path, body);
  if (!since) return null;
  const history = await versions(FORM_ROWS, "form_id", FORM_FIELDS, formId);
  return refusal(
    differences(history, FORM_FIELDS, since).map((d) => ({
      ...d,
      where: "Form",
    }))
  );
};

// The refusal for publishing `body` to this type (or one of its times), or
// null.
export const staleDraftProblem = async (
  path: string,
  body: string,
  typeId: number,
  timeId?: number
): Promise<string | null> => {
  const since = await writtenAgainst(path, body);
  if (!since) return null;

  const [timeVersions, slotVersions, nameVersions] = await Promise.all([
    versions(TIME_ROWS, "shift_times_id", TIME_FIELDS, typeId),
    versions(SLOT_ROWS, "time_position_id", SLOT_FIELDS, typeId),
    versions(TYPE_ROWS, "shift_name_id", TYPE_FIELDS, typeId),
  ]);
  const [slotNames] = await pool.query<RowDataPacket[]>(
    `SELECT p.time_position_id, p.shift_times_id, pt.position
     FROM op_shift_time_position p
     JOIN op_position_type pt ON pt.position_type_id = p.position_type_id
     JOIN op_shift_times t ON t.shift_times_id = p.shift_times_id
     WHERE t.shift_name_id = ?`,
    [typeId]
  );
  const slotById = new Map(slotNames.map((s) => [s.time_position_id, s]));
  const timeName = (id: number) =>
    dayjs(timeVersions.get(id)?.at(-1)?.start_time).format("MMM D, HH:mm");

  const changes = [
    // one time's draft only overwrites that time
    ...(timeId
      ? []
      : differences(nameVersions, TYPE_FIELDS, since).map((d) => ({
          ...d,
          where: "Shift type",
        }))),
    ...differences(timeVersions, TIME_FIELDS, since)
      .filter((d) => !timeId || d.id === timeId)
      .map((d) => ({ ...d, where: timeName(d.id) })),
    ...differences(slotVersions, SLOT_FIELDS, since)
      .filter((d) => !timeId || slotById.get(d.id)?.shift_times_id === timeId)
      .map((d) => ({
        ...d,
        where: `${timeName(slotById.get(d.id)?.shift_times_id)} ${slotById.get(d.id)?.position}`,
      })),
  ];
  return refusal(changes);
};
