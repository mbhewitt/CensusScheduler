import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { mayReadTraining, trainingNeedsSignIn } from "@/lib/trainingAccess";
import { pool } from "lib/database";

// used in training text and nowhere else
const isTrainingPicture = async (id: number) => {
  const [uses] = await pool.query<RowDataPacket[]>(
    "SELECT slug FROM op_content WHERE html REGEXP ?",
    [`/api/content/images/${id}([^0-9]|$)`]
  );
  return uses.length > 0 && uses.every((u) => u.slug.startsWith("training."));
};

// GET /api/content/images/<id> (#873 b): public, like the copy that shows it
// (middleware allowlists /api/content), except that a training picture needs
// sign-in like the course does (#992). Rows never change, so cache forever.
const image = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const id = Number(req.query.id);
  const [rows] = Number.isSafeInteger(id)
    ? await pool.query<RowDataPacket[]>(
        "SELECT mime, bytes FROM op_content_images WHERE id = ?",
        [id]
      )
    : [[]];
  const row = (rows as RowDataPacket[])[0];
  if (!row) {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const gated = trainingNeedsSignIn() && (await isTrainingPicture(id));
  if (gated && !mayReadTraining(req.cookies)) {
    return res
      .status(401)
      .json({ statusCode: 401, message: "Authentication required" });
  }
  res.setHeader("Content-Type", row.mime);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Cache-Control",
    gated ? "private, no-cache" : "public, max-age=31536000, immutable"
  );
  return res.status(200).send(row.bytes);
};

export default image;
