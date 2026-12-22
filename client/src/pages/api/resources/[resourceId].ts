import type { ResultSetHeader } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { parseResource } from "@/lib/resources";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// #702. PATCH: change a resource. DELETE: retire it (its bookings go with it).
export default withSuperAdmin(
  async (req: NextApiRequest, res: NextApiResponse) => {
    const id = Number(req.query.resourceId);
    let result: ResultSetHeader;
    if (req.method === "PATCH") {
      const resource = parseResource(req.body);
      if (typeof resource === "string") {
        return res.status(400).json({ statusCode: 400, message: resource });
      }
      [result] = await pool.query<ResultSetHeader>(
        `UPDATE op_resources SET changed_by = ${actor()}, name = ?, type = ?,
           quantity = ?, notes = ?
         WHERE resource_id = ? AND deleted_at IS NULL`,
        [resource.name, resource.type, resource.quantity, resource.notes, id]
      );
    } else if (req.method === "DELETE") {
      [result] = await pool.query<ResultSetHeader>(
        `UPDATE op_resources SET changed_by = ${actor()}, deleted_at = NOW()
         WHERE resource_id = ? AND deleted_at IS NULL`,
        [id]
      );
      await pool.query(
        `UPDATE op_resource_shifts SET changed_by = ${actor()}, removed_at = NOW()
         WHERE resource_id = ? AND removed_at IS NULL`,
        [id]
      );
    } else {
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    }
    if (!result.affectedRows) {
      return res.status(404).json({ statusCode: 404, message: "Not found" });
    }
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }
);
