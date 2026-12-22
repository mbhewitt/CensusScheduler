import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isGatedTrainingSlug, mayReadAllTraining } from "@/lib/trainingAccess";
import { pool } from "lib/database";

// GET /api/content → { [slug]: { id, html } } for every live (published) version;
// drafts never show here.
// Public (middleware allowlist): signed-out Home renders this copy too. Edits
// to a course that needs sign-in are left out for a signed-out visitor (#992).
const content = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id, slug, html FROM op_content WHERE valid_to IS NULL AND NOT is_draft"
  );
  const all = mayReadAllTraining(req.cookies);
  res.setHeader("Cache-Control", "private, no-cache");
  return res
    .status(200)
    .json(
      Object.fromEntries(
        rows
          .filter((r) => all || !isGatedTrainingSlug(r.slug))
          .map((r) => [r.slug, { html: r.html, id: r.id }])
      )
    );
};

export default content;
