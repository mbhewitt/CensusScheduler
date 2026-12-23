import type { NextApiRequest, NextApiResponse } from "next";

import { outboxKey } from "@/lib/session";
import { withAuth } from "@/lib/withAuth";

// #746: the key that seals this person's unsent notes on a shared tablet
// (utils/outbox.ts). Only ever for the signed-in account; never cached.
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
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ key: outboxKey(session.shiftboardId) });
  }
);
