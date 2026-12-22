import type { NextApiRequest, NextApiResponse } from "next";

import { telemetryRows, whoFrom } from "@/lib/accessLog";
import { pool } from "lib/database";

// POST /api/telemetry (#732, roadmap item 9): batches from the browser
// collector (components/telemetry/Telemetry.tsx). Only logged-in browsers and
// provisioned tablets are accepted, so the open internet can't fill the table.
// Always 204: the collector never retries or shows anything.
const str = (v: unknown, n: number) =>
  typeof v === "string" && v ? v.slice(0, n) : null;

const telemetry = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    return res.status(405).json({ statusCode: 405, message: "POST only" });
  }
  const { device, shiftboardId } = whoFrom(req.headers.cookie);
  let body: unknown = req.body;
  try {
    if (typeof body === "string") body = JSON.parse(body);
  } catch {
    body = null;
  }
  const rows = device || shiftboardId ? telemetryRows(body) : [];
  if (rows.length) {
    const ua = str(req.headers["user-agent"], 255);
    await pool
      .query(
        `INSERT INTO op_telemetry
           (at, kind, page, target, status, ms, message, shiftboard_id, device, user_agent)
         VALUES ${rows.map(() => "(UTC_TIMESTAMP(3) - INTERVAL ? MICROSECOND, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ")}`,
        rows.flatMap(([age, ...r]) => [
          (age as number) * 1000,
          ...r,
          shiftboardId,
          device,
          ua,
        ])
      )
      .catch((err) => console.warn("[telemetry] write failed:", err.message));
  }
  return res.status(204).end();
};

export default telemetry;
