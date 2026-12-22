import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import {
  entryAccess,
  LED_BY_SQL,
  loadForms,
  loadLayout,
  NOW_PT,
} from "@/lib/dataEntry";
import { ENTRY_SITES, rekeyDiff } from "@/lib/dataEntry.logic";
import { entryKeyReady } from "@/lib/entryCrypto";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #734 lab data entry.
// GET  ?year&view=mine|lead|all  what this person may do, the year's form
//      layout, and the forms they may see (mine = keyed by them; lead = keyed
//      during shifts they lead; all = everything, with per-keyer counts and the
//      blind re-key error rate).
// POST {year, site, shiftDate, shiftLabel, lane}  start an envelope
// POST {year, rekey: true}  start a blind re-key of someone else's envelope
const dataEntry = withAuth(async (req, res: NextApiResponse, session) => {
  const access = await entryAccess(req as NextApiRequest, session);
  const me = session.shiftboardId;
  const body =
    typeof req.body === "string" && req.body
      ? JSON.parse(req.body)
      : (req.body ?? {});
  const year = Number(req.query.year ?? body.year) || undefined;
  const [[latest]] = await pool.query<RowDataPacket[]>(
    "SELECT MAX(year) AS year FROM op_entry_layout"
  );
  const layoutYear = year ?? latest?.year ?? new Date().getFullYear();

  if (req.method === "GET") {
    if (!access.key && !access.lead && !access.view) {
      return res.status(200).json({ access, keyReady: entryKeyReady() });
    }
    if (!entryKeyReady()) {
      return res.status(503).json({
        statusCode: 503,
        message: "Data entry isn't set up on this server (no data key).",
      });
    }
    const fields = await loadLayout(layoutYear);
    const view = String(req.query.view ?? "mine");
    let forms: Awaited<ReturnType<typeof loadForms>> = [];
    let summary = null;
    if (view === "mine" && access.key) {
      forms = await loadForms("f.keyed_by = ? AND e.year = ?", [
        me,
        layoutYear,
      ]);
    } else if (view === "lead" && access.lead) {
      forms = await loadForms(`${LED_BY_SQL} AND e.year = ?`, [me, layoutYear]);
    } else if (view === "all" && access.view) {
      forms = await loadForms("e.year = ?", [layoutYear]);
      // re-key error rate: each re-keyed envelope against its original
      const byEnvelope = new Map<number, typeof forms>();
      for (const f of forms) {
        const list = byEnvelope.get(f.envelope.envelopeId) ?? [];
        list.push(f);
        byEnvelope.set(f.envelope.envelopeId, list);
      }
      let compared = 0;
      let differing = 0;
      for (const list of byEnvelope.values()) {
        const of = list[0].envelope.rekeyOf;
        if (of == null) continue;
        const d = rekeyDiff(fields ?? [], byEnvelope.get(of) ?? [], list);
        compared += d.compared;
        differing += d.differing;
      }
      summary = { rekey: { compared, differing } };
    } // else: a view they don't have — just the access and the layout
    // keyer names for the lists (playa names only)
    const ids = [...new Set(forms.map((f) => f.keyedBy))];
    const [names] = ids.length
      ? await pool.query<RowDataPacket[]>(
          "SELECT shiftboard_id, playa_name FROM op_volunteers WHERE shiftboard_id IN (?)",
          [ids]
        )
      : [[] as RowDataPacket[]];
    return res.status(200).json({
      access,
      fields,
      forms,
      keyers: Object.fromEntries(
        names.map((n) => [n.shiftboard_id, n.playa_name])
      ),
      keyReady: true,
      sites: ENTRY_SITES,
      summary,
      year: layoutYear,
    });
  }

  if (req.method === "POST") {
    if (!access.key) {
      return res.status(403).json({
        statusCode: 403,
        message: "Keying works only on a data-entry laptop.",
      });
    }
    if (!entryKeyReady()) {
      return res
        .status(503)
        .json({ statusCode: 503, message: "No data key on this server." });
    }
    if (!(await loadLayout(layoutYear))) {
      return res
        .status(400)
        .json({ statusCode: 400, message: `No ${layoutYear} form layout.` });
    }
    let header: {
      lane: string;
      rekeyOf: null | number;
      shiftDate: string;
      shiftLabel: string;
      site: string;
    };
    if (body?.rekey) {
      // Someone else's original envelope that nobody has re-keyed, or is
      // re-keying: a re-key left unfinished for an hour no longer counts (its
      // screen is gone, so it can't be resumed). Finished = as many forms.
      const [[pick]] = await pool.query<RowDataPacket[]>(
        `SELECT e.envelope_id, e.site, DATE_FORMAT(e.shift_date, '%Y-%m-%d') AS shift_date,
          e.shift_label, e.lane
        FROM op_entry_envelope AS e
        WHERE e.year = ? AND e.rekey_of IS NULL AND e.keyed_by <> ?
          AND EXISTS (SELECT 1 FROM op_entry_form AS f
            WHERE f.envelope_id = e.envelope_id AND NOT f.remove_form)
          AND NOT EXISTS (SELECT 1 FROM op_entry_envelope AS r
            WHERE r.rekey_of = e.envelope_id AND (
              (SELECT COUNT(*) FROM op_entry_form AS f
                WHERE f.envelope_id = r.envelope_id AND NOT f.remove_form) >=
              (SELECT COUNT(*) FROM op_entry_form AS f
                WHERE f.envelope_id = e.envelope_id AND NOT f.remove_form)
              OR COALESCE((SELECT MAX(f.keyed_at) FROM op_entry_form AS f
                WHERE f.envelope_id = r.envelope_id), r.keyed_at)
                > ${NOW_PT} - INTERVAL 1 HOUR))
        ORDER BY RAND() LIMIT 1`,
        [layoutYear, me]
      );
      if (!pick) {
        return res.status(404).json({
          statusCode: 404,
          message: "No envelope is waiting for a re-key.",
        });
      }
      header = {
        lane: pick.lane,
        rekeyOf: pick.envelope_id,
        shiftDate: pick.shift_date,
        shiftLabel: pick.shift_label,
        site: pick.site,
      };
    } else {
      const { lane = "", shiftDate, shiftLabel = "", site } = body ?? {};
      if (
        !ENTRY_SITES.includes(site) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(String(shiftDate)) ||
        typeof shiftLabel !== "string" ||
        shiftLabel.length > 16 ||
        typeof lane !== "string" ||
        lane.length > 8
      ) {
        return res
          .status(400)
          .json({ statusCode: 400, message: "Site and date are required." });
      }
      header = { lane, rekeyOf: null, shiftDate, shiftLabel, site };
    }
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO op_entry_envelope
        (year, site, shift_date, shift_label, lane, rekey_of, keyed_by, keyed_at, changed_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ${NOW_PT}, ${actor()})`,
      [
        layoutYear,
        header.site,
        header.shiftDate,
        header.shiftLabel,
        header.lane,
        header.rekeyOf,
        me,
      ]
    );
    return res.status(201).json({ envelopeId: result.insertId, ...header });
  }

  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
});

export default dataEntry;
