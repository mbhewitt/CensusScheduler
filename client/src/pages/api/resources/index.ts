import type { ResultSetHeader } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { parseResource, resourcesWithShifts } from "@/lib/resources";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// #702. GET: the catalogue with where each thing is booked. POST: add one.
export default withSuperAdmin(
  async (req: NextApiRequest, res: NextApiResponse) => {
    if (req.method === "GET") {
      return res.status(200).json(await resourcesWithShifts());
    }
    if (req.method !== "POST") {
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    }
    const resource = parseResource(req.body);
    if (typeof resource === "string") {
      return res.status(400).json({ statusCode: 400, message: resource });
    }
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO op_resources (changed_by, name, type, quantity, notes)
       VALUES (${actor()}, ?, ?, ?, ?)`,
      [resource.name, resource.type, resource.quantity, resource.notes]
    );
    return res.status(201).json({ id: result.insertId });
  }
);
