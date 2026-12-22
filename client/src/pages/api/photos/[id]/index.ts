import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { ROLE_CONTENT_EDITOR_ID, ROLE_SUPER_ADMIN_ID } from "@/constants";
import { actor } from "@/lib/actor";
import { isContentEditor } from "@/lib/authz";
import { emailText } from "@/lib/emailTemplates";
import {
  applyEdits,
  cleanEdits,
  cleanTags,
  deletePhotoFile,
  getPhotoFile,
  photoSize,
  putPhotoFile,
  toThumb,
} from "@/lib/photos";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";
import { enqueueEmail } from "lib/mail";

const CREDITS = ["playa", "world", "none"];
const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// #1063: tell the people who decide on removal requests (curators, i.e.
// ContentEditors; Admins when nobody holds that role). The requester and their
// note stay in the app.
const tellCurators = async (photoId: number) => {
  const holders = async (roleId: number) =>
    (
      await pool.query<RowDataPacket[]>(
        `SELECT v.shiftboard_id, v.playa_name, v.email
        FROM op_volunteer_roles AS r
        JOIN op_volunteers AS v ON v.shiftboard_id = r.shiftboard_id
        WHERE r.role_id = ? AND NOT r.remove_role AND v.email <> ''
          AND v.delete_volunteer = false`,
        [roleId]
      )
    )[0];
  let curators = await holders(ROLE_CONTENT_EDITOR_ID);
  if (!curators.length) curators = await holders(ROLE_SUPER_ADMIN_ID);
  for (const c of curators) {
    const { bodyText, subject } = await emailText(pool, "email.photo-removal", {
      link: `${APP_BASE_URL}/photos`,
      name: c.playa_name ?? "there",
      photo: String(photoId),
    });
    await enqueueEmail({
      to: c.email,
      recipientShiftboardId: Number(c.shiftboard_id),
      subject,
      bodyText,
      category: "photo-removal",
    });
  }
};

// The photo's owner and what this user may do with it (#762, Mew 11/30):
// owners edit and delete until a curator approves it; after that they can only
// ask for removal and a curator decides. Curators (ContentEditor) do anything.
export const loadPhoto = async (id: number, me: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM op_photos WHERE id = ?",
    [id]
  );
  const photo = rows[0];
  if (!photo) return null;
  const curator = await isContentEditor(me);
  const owner = photo.shiftboard_id === me;
  return {
    canEdit: curator || (owner && !photo.visible),
    canSee: curator || owner || Boolean(photo.visible),
    curator,
    owner,
    photo,
  };
};

// PATCH {description?, tags?, credit?, year?, edits?} (owner before approval,
// or curator), {visible} (curator), {removal: {note}} (anyone who can see an
// approved photo) or {removal: null} (curator: done with it).
// DELETE: owner before approval, or curator. Removes the files too.
const photoHandler = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const id = Number(req.query.id);
  const got = Number.isSafeInteger(id)
    ? await loadPhoto(id, session.shiftboardId)
    : null;
  if (!got?.canSee)
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  const { canEdit, curator, photo } = got;
  const deny = (message: string) =>
    res.status(403).json({ statusCode: 403, message });

  if (req.method === "DELETE") {
    if (!canEdit)
      return deny("It's been approved, so ask for it to be removed instead");
    await pool.query("DELETE FROM op_photo_thumbs WHERE photo_id = ?", [id]);
    await pool.query("DELETE FROM op_photos WHERE id = ?", [id]);
    for (const ref of new Set([photo.file_ref, photo.original_ref]))
      await deletePhotoFile(ref);
    return res.status(200).json({ id });
  }

  if (req.method !== "PATCH")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });

  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const set: Record<string, unknown> = {};

  if ("removal" in body) {
    if (body.removal === null) {
      if (!curator) return deny("ContentEditor role required");
      set.removal_requested_by = null;
      set.removal_note = null;
    } else {
      if (!photo.visible) return deny("Only approved photos need a request");
      set.removal_requested_by = session.shiftboardId;
      set.removal_note = String(body.removal?.note ?? "").slice(0, 2000);
    }
  }
  if ("visible" in body) {
    if (!curator) return deny("ContentEditor role required");
    set.visible = body.visible ? 1 : 0;
  }
  const edit = ["description", "tags", "credit", "year", "edits"].some(
    (k) => k in body
  );
  if (edit && !canEdit)
    return deny("It's been approved, so only a curator can change it");
  if ("description" in body)
    set.description = String(body.description ?? "").slice(0, 2000) || null;
  if ("tags" in body) set.tags = cleanTags(body.tags);
  if ("credit" in body) {
    if (!CREDITS.includes(body.credit))
      return res.status(400).json({ statusCode: 400, message: "Bad credit" });
    set.credit = body.credit;
  }
  if ("year" in body) {
    const year = Number(body.year);
    if (!(year >= 1990 && year <= new Date().getFullYear() + 1))
      return res.status(400).json({ statusCode: 400, message: "Bad year" });
    set.year = year;
  }

  let oldFile: string | null = null;
  let thumb: Buffer | null = null;
  if ("edits" in body) {
    const edits = cleanEdits(body.edits);
    if (!edits)
      return res.status(400).json({ statusCode: 400, message: "Bad edits" });
    const original = await getPhotoFile(photo.original_ref);
    const plain = edits.rotate === 0 && !edits.crop;
    const shown = plain
      ? { ...(await photoSize(original)), bytes: original }
      : await applyEdits(original, edits);
    set.width = shown.width;
    set.height = shown.height;
    set.edits = plain ? null : JSON.stringify(edits);
    set.file_ref = plain
      ? photo.original_ref
      : await putPhotoFile(photo.year, shown.bytes);
    if (photo.file_ref !== photo.original_ref) oldFile = photo.file_ref;
    thumb = await toThumb(shown.bytes);
  }

  const keys = Object.keys(set);
  if (!keys.length)
    return res
      .status(400)
      .json({ statusCode: 400, message: "Nothing to change" });
  await pool.query(
    `UPDATE op_photos SET ${keys.map((k) => `${k} = ?`).join(", ")},
       changed_by = ${actor()} WHERE id = ?`,
    [...keys.map((k) => set[k]), id]
  );
  if (thumb)
    await pool.query(
      "UPDATE op_photo_thumbs SET bytes = ? WHERE photo_id = ?",
      [thumb, id]
    );
  if (oldFile) await deletePhotoFile(oldFile);
  // once per waiting request, not each time someone presses the button again
  if (set.removal_requested_by && !photo.removal_requested_by) {
    // the request is saved and listed either way
    await tellCurators(id).catch((err) =>
      console.error(`[photos] removal notice for #${id} failed:`, err)
    );
  }
  return res.status(200).json({ id });
};

export default withAuth(photoHandler);
