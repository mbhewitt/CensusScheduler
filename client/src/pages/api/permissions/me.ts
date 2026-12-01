import type { NextApiRequest, NextApiResponse } from "next";

import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can } from "@/lib/permissions";
import { PERMISSIONS, type Permission } from "@/lib/permissions.logic";
import { withAuth } from "@/lib/withAuth";

// GET /api/permissions/me → { permissions } the signed-in user holds in
// general (not tied to one shift or person), for menus and page gates (#940).
// The server still checks every write with can().
const me = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const onPlaya = isOnPlayaRequest(req.cookies);
  const all = Object.keys(PERMISSIONS) as Permission[];
  const held = await Promise.all(all.map((p) => can(session, p, { onPlaya })));
  return res.status(200).json({ permissions: all.filter((_, i) => held[i]) });
};

export default withAuth(me);
