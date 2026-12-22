import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { withContentEditor } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// POST /api/content/images (#873 b), SuperAdmin / ContentEditor. Body = the raw image
// file with its Content-Type. → 201 { src }. No SVG (it can carry script).
const IMAGE_TYPES = ["image/gif", "image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export const config = { api: { bodyParser: false } };

const images = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const mime = String(req.headers["content-type"] ?? "").split(";")[0];
  if (!IMAGE_TYPES.includes(mime)) {
    return res.status(415).json({
      statusCode: 415,
      message: "Images must be PNG, JPEG, GIF or WebP.",
    });
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) {
      return res
        .status(413)
        .json({ statusCode: 413, message: "Images must be under 5 MB." });
    }
    chunks.push(chunk as Buffer);
  }
  if (!size) {
    return res.status(400).json({ statusCode: 400, message: "Empty image" });
  }
  const [ins] = await pool.query(
    `INSERT INTO op_content_images (mime, bytes, changed_by) VALUES (?, ?, ${actor()})`,
    [mime, Buffer.concat(chunks)]
  );
  return res.status(201).json({
    src: `/api/content/images/${(ins as { insertId: number }).insertId}`,
  });
};

export default withContentEditor(images, { images: true });
