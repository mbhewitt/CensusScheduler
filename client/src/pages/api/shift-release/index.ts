import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { withWriteGuard } from "@/lib/withWriteGuard";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

// /api/shift-release (#869): the release rows behind the shift embargo.
// GET  → [{ id, embargoFrom, shiftNameId, shiftName, releaseAt, closeAt, announcedAt }]
// POST { embargoFrom: "YYYY-MM-DD", releaseAt: "YYYY-MM-DDTHH:mm",
//        closeAt?: "YYYY-MM-DDTHH:mm" | null, shiftNameId?: number | null } (Pacific)
// DELETE ?id=… removes one. Edit = delete + add.
const shiftRelease = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET": {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT r.release_id, r.embargo_from, r.shift_name_id, sn.shift_name,
           r.release_at, r.close_at, r.announced_at
         FROM op_shift_release r
         LEFT JOIN op_shift_name sn ON sn.shift_name_id = r.shift_name_id
         ORDER BY r.release_at DESC`
      );
      return res.status(200).json(
        rows.map((r) => ({
          announcedAt: r.announced_at,
          closeAt: r.close_at,
          embargoFrom: r.embargo_from,
          id: r.release_id,
          releaseAt: r.release_at,
          shiftName: r.shift_name,
          shiftNameId: r.shift_name_id,
        }))
      );
    }
    case "POST": {
      let body: Record<string, unknown>;
      try {
        body = JSON.parse(req.body || "{}");
      } catch {
        return res.status(400).json({ statusCode: 400, message: "Bad JSON" });
      }
      const { closeAt, embargoFrom, releaseAt, shiftNameId } = body;
      const DT = /^\d{4}-\d{2}-\d{2}[T ]([01]\d|2[0-3]):[0-5]\d$/;
      if (
        typeof embargoFrom !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(embargoFrom) ||
        typeof releaseAt !== "string" ||
        !DT.test(releaseAt) ||
        (closeAt != null &&
          (typeof closeAt !== "string" || !DT.test(closeAt))) ||
        (shiftNameId != null && !Number.isSafeInteger(shiftNameId))
      ) {
        return res.status(400).json({
          statusCode: 400,
          message:
            "Need embargoFrom YYYY-MM-DD, releaseAt (and optional closeAt) YYYY-MM-DD HH:mm.",
        });
      }
      const toDb = (t: string) => `${t.replace("T", " ")}:00`;
      if (closeAt && toDb(closeAt as string) <= toDb(releaseAt))
        return res
          .status(400)
          .json({ statusCode: 400, message: "Close after it opens." });
      await pool.query(
        `INSERT INTO op_shift_release
           (changed_by, embargo_from, shift_name_id, release_at, close_at)
         VALUES (${actor()}, ?, ?, ?, ?)`,
        [
          embargoFrom,
          shiftNameId ?? null,
          toDb(releaseAt),
          closeAt ? toDb(closeAt as string) : null,
        ]
      );
      return res.status(201).json({ statusCode: 201, message: "Created" });
    }
    case "DELETE": {
      const id = Number(req.query.id);
      if (!Number.isInteger(id)) {
        return res.status(400).json({ statusCode: 400, message: "Bad id" });
      }
      // stamp who, so the row's last version in history names the deleter
      await pool.query(
        `UPDATE op_shift_release SET changed_by = ${actor()} WHERE release_id = ?`,
        [id]
      );
      await pool.query("DELETE FROM op_shift_release WHERE release_id = ?", [
        id,
      ]);
      return res.status(200).json({ statusCode: 200, message: "OK" });
    }
    default:
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
  }
};

// SuperAdmin writes, like the rest of the Dates page.
export default withWriteGuard(shiftRelease, "superadmin", { draft: true });
