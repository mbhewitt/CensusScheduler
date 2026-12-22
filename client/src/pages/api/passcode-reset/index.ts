import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET /api/passcode-reset?q= — #940 R2: find someone to reset their passcode.
// Only what's needed to confirm who it is (Mew 11/30): playa name, default
// world name, masked email. The reset itself is the passcode PATCH.
export const maskEmail = (email: string) => {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "";
  const dot = domain.lastIndexOf(".");
  const tld = dot > 0 ? domain.slice(dot) : "";
  return `${user[0]}•••@${domain[0]}•••${tld}`;
};

const passcodeReset = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  if (
    !(await can(session, "volunteer_passcode:reset", {
      onPlaya: isOnPlayaRequest(req.cookies),
    }))
  ) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }
  const q = String(req.query.q ?? "").trim();
  if (q.length < 2) return res.status(200).json([]);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id, playa_name, world_name, email
     FROM op_volunteers
     WHERE NOT delete_volunteer
       AND (playa_name COLLATE utf8mb4_general_ci LIKE ?
         OR world_name COLLATE utf8mb4_general_ci LIKE ?)
     ORDER BY playa_name COLLATE utf8mb4_general_ci
     LIMIT 20`,
    [like, like]
  );
  return res.status(200).json(
    rows.map((r) => ({
      email: maskEmail(String(r.email ?? "")),
      playaName: r.playa_name ?? "",
      shiftboardId: Number(r.shiftboard_id),
      worldName: r.world_name ?? "",
    }))
  );
};

export default withAuth(passcodeReset);
