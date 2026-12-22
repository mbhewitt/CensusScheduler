import type { NextApiRequest, NextApiResponse } from "next";

import { selectNotes } from "@/lib/notes";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { withAuth } from "@/lib/withAuth";

// GET /api/notes (#744): every shift's notes, to review after the fact.
// Needs a grant that isn't tied to one shift (coordinators, Managers, Admins).
export default withAuth(
  async (
    req: NextApiRequest,
    res: NextApiResponse,
    session: { shiftboardId: number }
  ) => {
    if (req.method !== "GET")
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    const onPlaya = isOnPlayaRequest(req.cookies);
    if (!(await can(session, "shift_notes:view", { onPlaya })))
      return res.status(403).json({
        statusCode: 403,
        message: "Only coordinators read every shift's notes.",
      });
    return res.status(200).json(await selectNotes("n.shiftboard_id IS NULL", []));
  }
);
