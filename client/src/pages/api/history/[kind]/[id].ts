import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// Fixed map, never user input, so the names are safe to interpolate.
const KINDS: Record<string, { col: string; idCol: string; table: string }> = {
  category: {
    col: "description",
    idCol: "shift_category_id",
    table: "op_shift_category",
  },
  position: {
    col: "position_details",
    idCol: "position_type_id",
    table: "op_position_type",
  },
  type: {
    col: "shift_details",
    idCol: "shift_name_id",
    table: "op_shift_name",
  },
};

const toPacific = (unixSeconds: number) =>
  new Date(unixSeconds * 1000).toLocaleString("sv-SE", {
    timeZone: "America/Los_Angeles",
  });

// GET /api/history/[kind]/[id] (#795 a2), SuperAdmin only: past versions of a
// shift type / position / category description, newest first, from the
// system-versioned row history (#620). [{ id, html, savedAt, changedBy }]
// The oldest version predates history (024 snapshot): savedAt "" for it.
const history = async (req: NextApiRequest, res: NextApiResponse) => {
  const kind = KINDS[String(req.query.kind)];
  const id = Number(req.query.id);
  if (req.method !== "GET") {
    return res.status(405).json({ statusCode: 405, message: "GET only" });
  }
  if (!kind || !Number.isSafeInteger(id)) {
    return res.status(400).json({ statusCode: 400, message: "Bad kind or id" });
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT h.${kind.col} AS html, h.changed_by, UNIX_TIMESTAMP(h.ROW_START) AS ts,
       v.playa_name
     FROM ${kind.table} FOR SYSTEM_TIME ALL h
     LEFT JOIN op_volunteers v ON v.shiftboard_id = h.changed_by
     WHERE h.${kind.idCol} = ?
     ORDER BY h.ROW_START`,
    [id]
  );
  // a row version is written on ANY column change; keep the ones where the
  // description itself changed
  const versions: object[] = [];
  let last: string | null = null;
  for (const [i, r] of rows.entries()) {
    const html = r.html ?? "";
    if (html === last) continue;
    last = html;
    const isSnapshot = i === 0 && r.changed_by === null;
    versions.push({
      changedBy: isSnapshot
        ? "before history was kept"
        : (r.playa_name ?? (r.changed_by ? `#${r.changed_by}` : "system")),
      html,
      id: i + 1,
      savedAt: isSnapshot ? "" : toPacific(Number(r.ts)),
    });
  }
  return res.status(200).json(versions.reverse());
};

export default withSuperAdmin(history);
