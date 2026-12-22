import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// GET /api/share-qr (#641): what the "share Census" code points to. A link code
// tagged "download" on /qr-codes wins, design included; otherwise this app.
// Only link codes: a WiFi or text code can hold a password.
const shareQr = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT qr_id, payload FROM op_qr_codes WHERE purpose = 'download' AND qr_type = 'link'"
  );
  return res.status(200).json({
    appUrl: APP_BASE_URL,
    imageSrc: rows[0] ? `/api/qr/${rows[0].qr_id}.png` : null,
    url: rows[0]?.payload ?? APP_BASE_URL,
  });
};

export default withAuth(shareQr);
