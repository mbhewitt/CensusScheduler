import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor, withSystem } from "@/lib/actor";
import { pool } from "lib/database";

// POST /api/cron/reconcile-ids[?dryRun=1] (#875; was ~/census-etl/
// reconcile_ids.py, Mew 2026-07-10). Re-keys app accounts stuck on a
// fabricated shiftboard_id to their canonical sb_pinfo id (matched by email),
// once the Shiftboard ETL has learned it. Only the safe no-merge case: if the
// canonical id already has an account, it's reported, not touched.
// Bearer CRON_SECRET; row history records "system: reconcile-id".
const TABLES = [
  "op_volunteers",
  "op_volunteer_shifts",
  "op_volunteer_roles",
  "op_saps",
];
const CANDIDATES = `SELECT v.shiftboard_id AS old_id,
  (SELECT p.shiftboard_id FROM sb_pinfo p
     WHERE LOWER(TRIM(p.email)) = LOWER(TRIM(v.email))
     ORDER BY (p.valid_to IS NULL) DESC, p.valid_from DESC LIMIT 1) AS new_id
FROM op_volunteers v
WHERE v.delete_volunteer = 0 AND v.email IS NOT NULL AND v.email <> ''
  AND v.shiftboard_id NOT IN (SELECT shiftboard_id FROM sb_pinfo)
  AND LOWER(TRIM(v.email)) IN (SELECT LOWER(TRIM(email)) FROM sb_pinfo)`;

const reconcileIds = async (req: NextApiRequest, res: NextApiResponse) => {
  const dryRun = req.query.dryRun === "1";
  const [cands] = await pool.query<RowDataPacket[]>(CANDIDATES);
  const fixed: { from: number; to: number }[] = [];
  const merges: { from: number; to: number }[] = [];
  for (const { new_id: to, old_id: from } of cands) {
    if (to == null || to === from) continue;
    const [taken] = await pool.query<RowDataPacket[]>(
      "SELECT 1 FROM op_volunteers WHERE shiftboard_id = ?",
      [to]
    );
    if (taken.length) {
      merges.push({ from, to });
      continue;
    }
    if (!dryRun) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query("SET FOREIGN_KEY_CHECKS = 0");
        for (const t of TABLES) {
          await conn.query(
            `UPDATE ${t} SET changed_by = ${actor()}, shiftboard_id = ? WHERE shiftboard_id = ?`,
            [to, from]
          );
        }
        // Shiftboard knows them, so they are not a new person (#780)
        await conn.query(
          `UPDATE op_volunteers SET changed_by = ${actor()}, create_volunteer = false WHERE shiftboard_id = ?`,
          [to]
        );
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        await conn.query("SET FOREIGN_KEY_CHECKS = 1");
        conn.release();
      }
    }
    fixed.push({ from, to });
  }
  return res.status(200).json({ dryRun, fixed, merges });
};

export default withSystem("reconcile-id", reconcileIds);
