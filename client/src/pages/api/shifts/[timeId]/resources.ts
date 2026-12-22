import type { RowDataPacket } from "mysql2";
import type { NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isSuperAdmin } from "@/lib/authz";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { loadResources, resourcesWithShifts } from "@/lib/resources";
import { withAuth } from "@/lib/withAuth";
import type { IResShiftResources } from "@/components/types/resources";
import { pool } from "lib/database";

// #702: what a shift time takes with it. GET: those with resources:view (its
// leads, VCs, Admins). POST {resourceId, quantity} and DELETE ?resourceId:
// Admins.
export default withAuth(async (req, res: NextApiResponse, session) => {
  const timeId = Number(req.query.timeId);
  const manage = await isSuperAdmin(session.shiftboardId);
  const fail = (status: number, message: string) =>
    res.status(status).json({ statusCode: status, message });

  if (req.method === "GET") {
    const view =
      manage ||
      (await can(session, "resources:view", {
        onPlaya: isOnPlayaRequest(req.cookies),
        shiftTimesId: timeId,
      }));
    if (!view) return fail(403, "Not allowed");
    const assigned: IResShiftResources["assigned"] = [];
    for (const { out: _, shifts, ...resource } of await resourcesWithShifts()) {
      const here = shifts.find((s) => s.timeId === timeId);
      if (here) {
        assigned.push({ ...resource, inUse: here.inUse, taken: here.quantity });
      }
    }
    return res.status(200).json({
      assigned,
      catalogue: manage ? await loadResources() : null,
    } satisfies IResShiftResources);
  }

  if (req.method !== "POST" && req.method !== "DELETE") {
    return fail(405, "Method not allowed");
  }
  if (!manage) return fail(403, "Admin role required");

  if (req.method === "DELETE") {
    await pool.query(
      `UPDATE op_resource_shifts SET changed_by = ${actor()}, removed_at = NOW()
       WHERE resource_id = ? AND shift_times_id = ? AND removed_at IS NULL`,
      [Number(req.query.resourceId), timeId]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }

  const { quantity, resourceId } = JSON.parse(req.body || "{}");
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10_000) {
    return fail(400, "How many, 1 or more.");
  }
  const [[found]] = await pool.query<RowDataPacket[]>(
    `SELECT 1 FROM op_resources AS r JOIN op_shift_times AS st
       ON st.shift_times_id = ? AND st.remove_shift_time = false
     WHERE r.resource_id = ? AND r.deleted_at IS NULL`,
    [timeId, Number(resourceId)]
  );
  if (!found) return fail(404, "Not found");
  await pool.query(
    `INSERT INTO op_resource_shifts
       (changed_by, resource_id, shift_times_id, quantity)
     VALUES (${actor()}, ?, ?, ?)
     ON DUPLICATE KEY UPDATE changed_by = VALUES(changed_by),
       quantity = VALUES(quantity), removed_at = NULL`,
    [Number(resourceId), timeId, quantity]
  );
  return res.status(200).json({ statusCode: 200, message: "OK" });
});
