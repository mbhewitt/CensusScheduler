import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { NOW_PT } from "@/lib/content";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// #702. POST {shiftboardId, quantity}: hand it out. PATCH {checkoutId}: it's
// back. Handing out more than there are is recorded and shown, not refused:
// the count in the catalogue may be the thing that is wrong.
export default withSuperAdmin(
  async (req: NextApiRequest, res: NextApiResponse) => {
    const resourceId = Number(req.query.resourceId);
    const fail = (status: number, message: string) =>
      res.status(status).json({ statusCode: status, message });
    const body = JSON.parse(req.body || "{}");

    if (req.method === "PATCH") {
      const [result] = await pool.query<ResultSetHeader>(
        `UPDATE op_resource_checkouts SET changed_by = ${actor()},
           returned_at = ${NOW_PT}
         WHERE checkout_id = ? AND resource_id = ? AND returned_at IS NULL`,
        [Number(body.checkoutId), resourceId]
      );
      if (!result.affectedRows) return fail(404, "Not found");
      return res.status(200).json({ statusCode: 200, message: "OK" });
    }
    if (req.method !== "POST") return fail(405, "Method not allowed");

    const { quantity, shiftboardId } = body;
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10_000) {
      return fail(400, "How many, 1 or more.");
    }
    const [[found]] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM op_resources AS r JOIN op_volunteers AS v
         ON v.shiftboard_id = ? AND v.delete_volunteer = false
       WHERE r.resource_id = ? AND r.deleted_at IS NULL`,
      [Number(shiftboardId), resourceId]
    );
    if (!found) return fail(404, "Not found");
    await pool.query(
      `INSERT INTO op_resource_checkouts
         (changed_by, resource_id, shiftboard_id, quantity, out_at)
       VALUES (${actor()}, ?, ?, ?, ${NOW_PT})`,
      [resourceId, Number(shiftboardId), quantity]
    );
    return res.status(201).json({ statusCode: 201, message: "OK" });
  }
);
