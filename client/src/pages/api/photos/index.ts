import { promises as fs } from "node:fs";

import formidable from "formidable";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isContentEditor } from "@/lib/authz";
import {
  cleanTags,
  defaultPhotoYear,
  MAX_PHOTO_BYTES,
  putPhotoFile,
  sha256,
  toStoredJpeg,
  toThumb,
} from "@/lib/photos";
import { photoUploadsClosed } from "@/lib/onPlaya";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// formidable streams the multipart body itself
export const config = { api: { bodyParser: false } };

const CREDITS = ["playa", "world", "none"];

// the name shown with a photo: the uploader's choice (Mew 11/30)
export const PHOTO_SELECT = `
  SELECT p.id, p.shiftboard_id AS ownerId, p.year, p.width, p.height,
    p.description, p.tags, p.credit, p.visible, p.edits,
    p.removal_requested_by IS NOT NULL AS removalRequested, p.removal_note,
    p.created_at AS createdAt,
    CASE p.credit WHEN 'playa' THEN v.playa_name
      WHEN 'world' THEN v.world_name END AS creditName
  FROM op_photos p
  LEFT JOIN op_volunteers v ON v.shiftboard_id = p.shiftboard_id`;

// GET ?view=mine|shared|curate: your photos, approved ones, or (curators)
// everything, removal requests first. POST (multipart): upload one photo.
const photosHandler = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const me = session.shiftboardId;
  if (req.method === "GET") {
    const view = String(req.query.view ?? "mine");
    const curator = await isContentEditor(me);
    if (view === "curate" && !curator)
      return res
        .status(403)
        .json({ statusCode: 403, message: "ContentEditor role required" });
    const [rows] = await pool.query<RowDataPacket[]>(
      view === "curate"
        ? `${PHOTO_SELECT} ORDER BY removalRequested DESC, p.visible, p.id DESC`
        : view === "shared"
          ? `${PHOTO_SELECT} WHERE p.visible = 1 ORDER BY p.year DESC, p.id DESC`
          : `${PHOTO_SELECT} WHERE p.shiftboard_id = ? ORDER BY p.id DESC`,
      [me]
    );
    return res.status(200).json(
      rows.map((r) => ({
        ...r,
        // a removal note is between the asker and the curators
        removal_note: curator ? r.removal_note : undefined,
        mine: r.ownerId === me,
        removalRequested: Boolean(r.removalRequested),
        visible: Boolean(r.visible),
      }))
    );
  }

  if (req.method !== "POST")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });

  if (photoUploadsClosed(req.cookies))
    return res.status(403).json({
      statusCode: 403,
      message:
        "Photos can't be uploaded from a Census tablet or on playa. Add them from your own phone or computer when you are online.",
    });

  const form = formidable({ maxFileSize: MAX_PHOTO_BYTES });
  let fields, files;
  try {
    [fields, files] = await form.parse(req);
  } catch {
    return res
      .status(413)
      .json({ statusCode: 413, message: "Photos can be up to 25 MB each" });
  }
  const field = (k: string) => fields[k]?.[0] ?? "";
  const upload = files.file?.[0];
  if (!upload)
    return res
      .status(400)
      .json({ statusCode: 400, message: "No `file` provided" });
  try {
    if (field("consent") !== "yes")
      return res.status(400).json({
        statusCode: 400,
        message: "Please agree to how we may use your photos",
      });
    const year = Number(field("year")) || defaultPhotoYear();
    if (year < 1990 || year > new Date().getFullYear() + 1)
      return res.status(400).json({ statusCode: 400, message: "Bad year" });
    const credit = CREDITS.includes(field("credit"))
      ? field("credit")
      : "playa";

    const raw = await fs.readFile(upload.filepath);
    const sha = sha256(raw);
    const [dupe] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM op_photos WHERE shiftboard_id = ? AND sha256 = ?",
      [me, sha]
    );
    if (dupe.length)
      return res
        .status(200)
        .json({ duplicate: true, id: dupe[0].id as number });

    let jpeg;
    try {
      jpeg = await toStoredJpeg(raw);
    } catch {
      return res
        .status(400)
        .json({
          statusCode: 400,
          message: "That file isn't a photo we can read",
        });
    }
    const ref = await putPhotoFile(year, jpeg.bytes);
    // the consent text as it read at upload (null = the built-in wording)
    const [consent] = await pool.query<RowDataPacket[]>(
      "SELECT id FROM op_content WHERE slug = 'photos.consent' AND valid_to IS NULL ORDER BY id DESC LIMIT 1"
    );
    const [ins] = await pool.query<ResultSetHeader>(
      `INSERT INTO op_photos (shiftboard_id, year, original_ref, file_ref, sha256,
         width, height, description, tags, credit, consent_content_id,
         consent_at, changed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ${actor()})`,
      [
        me,
        year,
        ref,
        ref,
        sha,
        jpeg.width,
        jpeg.height,
        field("description").slice(0, 2000) || null,
        cleanTags(field("tags")),
        credit,
        consent[0]?.id ?? null,
      ]
    );
    await pool.query(
      "INSERT INTO op_photo_thumbs (photo_id, bytes) VALUES (?, ?)",
      [ins.insertId, await toThumb(jpeg.bytes)]
    );
    return res.status(201).json({ id: ins.insertId });
  } finally {
    await fs.rm(upload.filepath, { force: true });
  }
};

export default withAuth(photosHandler);
