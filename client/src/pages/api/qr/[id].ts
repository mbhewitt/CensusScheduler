import type { NextApiRequest, NextApiResponse } from "next";

import { isSuperAdmin } from "@/lib/authz";
import { readSessionFromRequest } from "@/lib/session";
import { renderPng, SIZE_PRESETS } from "lib/qr";
import { getQrById } from "lib/qrDb";

// GET /api/qr/[id].png — perm-link to the web-size PNG of a QR by id. Link and
// calendar codes are public, so they can be embedded anywhere (allowlisted in
// middleware.ts). The others can carry a password or any text: signed-in Admins
// only.
const PUBLIC_TYPES = ["link", "calendar"];

const qrImage = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res.status(405).json({ statusCode: 405, message: "Method not allowed" });
  }
  const id = Number(String(req.query.id ?? "").replace(/\.png$/, ""));
  if (!Number.isFinite(id)) {
    return res.status(400).json({ statusCode: 400, message: "Bad id" });
  }
  const row = await getQrById(id);
  const isPublic = PUBLIC_TYPES.includes(row?.qrType ?? "");
  const session = isPublic ? null : await readSessionFromRequest(req);
  if (
    !row ||
    (!isPublic &&
      !(session && (await isSuperAdmin(session.shiftboardId))))
  ) {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const png = await renderPng(row.payload, row.settings, SIZE_PRESETS.web.px);
  res.setHeader("Content-Type", "image/png");
  res.setHeader(
    "Cache-Control",
    isPublic ? "public, max-age=300" : "private, no-store"
  );
  return res.send(png);
};

export default qrImage;
