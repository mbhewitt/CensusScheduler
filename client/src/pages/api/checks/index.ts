import type { NextApiRequest, NextApiResponse } from "next";

import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { getCspStandings } from "lib/cspDb";
import { pool } from "lib/database";

// GET /api/checks (#774), Admin only: everyone who owes Census Shift Points and
// has not yet earned them, with what they signed up for beside what they earned.
const checks = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  const standings = await getCspStandings(pool);
  return res
    .status(200)
    .json({ short: standings.filter((s) => s.earned < s.required) });
};

export default withSuperAdmin(checks);
