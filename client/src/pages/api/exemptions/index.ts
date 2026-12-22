import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResExemptions } from "@/components/types/exemptions";
import { ROLE_EXEMPT_ID } from "@/constants";
import { actor } from "@/lib/actor";
import { requirementList } from "@/lib/exemptions";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// /api/exemptions — the /exemptions page (#613). Needs exemptions:manage.
//   GET                                          → requirements + exemptions
//   POST   { shiftboardId, requirement, reason } → exempt (grants Exempt role)
//   DELETE ?shiftboardId=&requirement=           → end it (the last one also
//                                                  takes the role away)
const exemptions = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (
    !(await can(session, "exemptions:manage", {
      onPlaya: isOnPlayaRequest(req.cookies),
    }))
  ) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }
  const bad = (message: string) =>
    res.status(400).json({ statusCode: 400, message });

  if (req.method === "GET") {
    const [requirements, [rows]] = await Promise.all([
      requirementList(),
      pool.query<RowDataPacket[]>(
        `SELECT e.shiftboard_id, v.playa_name, v.world_name, e.requirement,
           e.reason, vr.shiftboard_id IS NOT NULL AS active
         FROM op_exemptions AS e
         JOIN op_volunteers AS v
           ON v.shiftboard_id = e.shiftboard_id AND NOT v.delete_volunteer
         LEFT JOIN op_volunteer_roles AS vr
           ON vr.shiftboard_id = e.shiftboard_id AND vr.role_id = ?
           AND NOT vr.remove_role
         ORDER BY v.playa_name COLLATE utf8mb4_general_ci, e.shiftboard_id,
           e.requirement`,
        [ROLE_EXEMPT_ID]
      ),
    ]);
    const labels = new Map(requirements.map((r) => [r.key, r.label]));
    const body: IResExemptions = {
      requirements,
      exemptions: rows.map((r) => ({
        active: Boolean(r.active),
        label: labels.get(r.requirement) ?? r.requirement,
        playaName: r.playa_name ?? "",
        reason: r.reason,
        requirement: r.requirement,
        shiftboardId: Number(r.shiftboard_id),
        worldName: r.world_name ?? "",
      })),
    };
    return res.status(200).json(body);
  }

  if (req.method === "POST") {
    const body =
      typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    const { shiftboardId, requirement } = body ?? {};
    const reason = String(body?.reason ?? "").trim();
    if (!(await requirementList()).some((r) => r.key === requirement)) {
      return bad("Choose a requirement.");
    }
    if (reason.length > 255) {
      return bad("Keep the reason under 255 characters.");
    }
    const [[volunteer]] = await pool.query<RowDataPacket[]>(
      `SELECT 1 FROM op_volunteers
       WHERE shiftboard_id = ? AND NOT delete_volunteer`,
      [Number(shiftboardId)]
    );
    if (!volunteer) return bad("Choose a volunteer.");
    await pool.query(
      `INSERT INTO op_exemptions (shiftboard_id, requirement, reason, changed_by)
       VALUES (?, ?, ?, ${actor()})
       ON DUPLICATE KEY UPDATE reason = VALUES(reason),
         changed_by = VALUES(changed_by)`,
      [Number(shiftboardId), requirement, reason]
    );
    await pool.query(
      `INSERT INTO op_volunteer_roles
         (changed_by, add_role, remove_role, role_id, shiftboard_id)
       VALUES (${actor()}, true, false, ?, ?)
       ON DUPLICATE KEY UPDATE changed_by = VALUES(changed_by),
         add_role = true, remove_role = false`,
      [ROLE_EXEMPT_ID, Number(shiftboardId)]
    );
    return res.status(201).json({ statusCode: 201, message: "Added" });
  }

  if (req.method === "DELETE") {
    const shiftboardId = Number(req.query.shiftboardId);
    const key = [shiftboardId, String(req.query.requirement)];
    // stamp who removed it on the closing version, then remove
    await pool.query(
      `UPDATE op_exemptions SET changed_by = ${actor()}
       WHERE shiftboard_id = ? AND requirement = ?`,
      key
    );
    await pool.query(
      "DELETE FROM op_exemptions WHERE shiftboard_id = ? AND requirement = ?",
      key
    );
    await pool.query(
      `UPDATE op_volunteer_roles
       SET changed_by = ${actor()}, add_role = false, remove_role = true
       WHERE role_id = ? AND shiftboard_id = ? AND NOT remove_role
         AND NOT EXISTS
           (SELECT 1 FROM op_exemptions WHERE shiftboard_id = ?)`,
      [ROLE_EXEMPT_ID, shiftboardId, shiftboardId]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }

  return res
    .status(405)
    .json({ statusCode: 405, message: "Method not allowed" });
};

export default withAuth(exemptions);
