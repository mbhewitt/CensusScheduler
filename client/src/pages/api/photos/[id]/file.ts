import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { getPhotoFile } from "@/lib/photos";
import { withAuth } from "@/lib/withAuth";
import { loadPhoto } from "@/pages/api/photos/[id]";
import { pool } from "lib/database";

// GET ?size=thumb|full|original: the image itself, for whoever may see the
// photo; the unedited original only for its owner and curators. Callers add
// ?v=<edits> so an edit isn't hidden behind the cache.
const fileHandler = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const id = Number(req.query.id);
  const got = Number.isSafeInteger(id)
    ? await loadPhoto(id, session.shiftboardId)
    : null;
  const size = String(req.query.size ?? "full");
  if (!got?.canSee || (size === "original" && !got.owner && !got.curator))
    return res.status(404).json({ statusCode: 404, message: "Not found" });

  let bytes: Buffer;
  if (size === "thumb") {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT bytes FROM op_photo_thumbs WHERE photo_id = ?",
      [id]
    );
    bytes = rows[0]?.bytes;
  } else {
    bytes = await getPhotoFile(
      size === "original" ? got.photo.original_ref : got.photo.file_ref
    );
  }
  res.setHeader("Content-Type", "image/jpeg");
  res.setHeader("Cache-Control", "private, max-age=86400");
  if (req.query.download)
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="census-photo-${id}.jpg"`
    );
  return res.status(200).send(bytes);
};

export default withAuth(fileHandler);
