import type { RowDataPacket } from "mysql2";
import type { NextApiRequest } from "next";

import type {
  EntryAnswers,
  EntryField,
  EntryFormRow,
} from "@/lib/dataEntry.logic";
import { isDataEntryDevice } from "@/lib/device";
import { unseal } from "@/lib/entryCrypto";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { pool } from "lib/database";

// #734 lab data entry: who may do what, and reading the sealed forms.
// Keying and editing need a data-entry laptop (Mew 2026-11-26: "only run on
// provisioned laptops in the lab"), for everyone. Viewing and export are by
// permission from any device (the statistician works off-site).

export interface EntryAccess {
  device: boolean; // this is a data-entry laptop
  export: boolean;
  key: boolean; // key and fix their own forms (on a laptop)
  laptopNeeded: boolean; // may key or lead, but this is not such a laptop
  lead: boolean; // fix forms from shifts they lead (on a laptop)
  view: boolean; // see every form, read-only
}

export const entryAccess = async (
  req: NextApiRequest,
  session: { shiftboardId: number }
): Promise<EntryAccess> => {
  const ctx = { onPlaya: isOnPlayaRequest(req.cookies) };
  const device = isDataEntryDevice(req.cookies);
  const [key, lead, view, exp] = await Promise.all([
    can(session, "entry:key", ctx),
    can(session, "entry:lead", ctx),
    can(session, "entry:view", ctx),
    can(session, "entry:export", ctx),
  ]);
  return {
    device,
    export: exp,
    key: device && key,
    laptopNeeded: !device && (key || lead),
    lead: device && lead,
    view,
  };
};

export const loadLayout = async (year: number) => {
  const [[row]] = await pool.query<RowDataPacket[]>(
    "SELECT fields FROM op_entry_layout WHERE year = ?",
    [year]
  );
  if (!row) return null;
  return (
    typeof row.fields === "string" ? JSON.parse(row.fields) : row.fields
  ) as EntryField[];
};

export const sealContext = (envelopeId: number, seq: number) =>
  `${envelopeId}:${seq}`;

// Pacific now, like shift times (a lead's shift scopes what they see)
export const NOW_PT = "CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')";

// Forms keyed during a shift this person leads (any lead position on it)
export const LED_BY_SQL = `EXISTS (
  SELECT 1 FROM op_volunteer_shifts AS vs
  JOIN op_shift_time_position AS stp
    ON stp.time_position_id = vs.time_position_id AND NOT stp.remove_time_position
  JOIN op_position_type AS pt
    ON pt.position_type_id = stp.position_type_id AND pt.lead
  JOIN op_shift_times AS st
    ON st.shift_times_id = stp.shift_times_id AND NOT st.remove_shift_time
  WHERE vs.shiftboard_id = ? AND NOT vs.remove_shift
    AND f.keyed_at BETWEEN st.start_time AND st.end_time)`;

const FORM_SELECT = `SELECT f.form_id, f.envelope_id, f.seq, f.answers,
    f.keyed_by, DATE_FORMAT(f.keyed_at, '%Y-%m-%d %H:%i:%s') AS keyed_at,
    e.site, DATE_FORMAT(e.shift_date, '%Y-%m-%d') AS shift_date,
    e.shift_label, e.lane, e.rekey_of, e.year
  FROM op_entry_form AS f
  JOIN op_entry_envelope AS e ON e.envelope_id = f.envelope_id
  WHERE NOT f.remove_form`;

const toRow = (r: RowDataPacket): EntryFormRow & { year: number } => ({
  answers: unseal(
    r.answers as Buffer,
    sealContext(r.envelope_id, r.seq)
  ) as EntryAnswers,
  envelope: {
    envelopeId: r.envelope_id,
    lane: r.lane,
    rekeyOf: r.rekey_of,
    shiftDate: r.shift_date,
    shiftLabel: r.shift_label,
    site: r.site,
  },
  formId: r.form_id,
  keyedAt: r.keyed_at,
  keyedBy: Number(r.keyed_by),
  seq: r.seq,
  year: r.year,
});

// Decrypted forms matching `where` (appended with AND), oldest first
export const loadForms = async (where = "TRUE", params: unknown[] = []) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `${FORM_SELECT} AND ${where} ORDER BY f.envelope_id, f.seq`,
    params
  );
  return rows.map(toRow);
};
