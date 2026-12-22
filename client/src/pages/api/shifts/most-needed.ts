import type { NextApiRequest, NextApiResponse } from "next";

import { mostNeeded } from "@/lib/mostNeeded";
import { readSessionFromRequest } from "@/lib/session";

// GET /api/shifts/most-needed (#604): the least-full shifts ahead. Open like
// the shift list it sits above.
const mostNeededShifts = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const session = await readSessionFromRequest(req);
  return res.status(200).json(await mostNeeded(session?.shiftboardId));
};

export default mostNeededShifts;
