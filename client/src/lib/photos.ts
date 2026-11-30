import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

import convert from "heic-convert";
import sharp from "sharp";

// #762 photo upload: convert, edit and store volunteers' Census photos.

export const MAX_PHOTO_BYTES = 25 * 1024 * 1024;
const MAX_SIDE = 4096; // big enough to print, small enough to store (Mew 11/30)
const THUMB_SIDE = 480;

export interface IPhotoEdits {
  // fractions of the rotated photo, 0–1
  crop?: { height: number; left: number; top: number; width: number };
  rotate: 0 | 90 | 180 | 270;
}

// photos are "of" the last Burn: before August they're still last year's
export const defaultPhotoYear = (d = new Date()) =>
  d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;

export const cleanTags = (input: unknown) =>
  [
    ...new Set(
      String(input ?? "")
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
    ),
  ]
    .join(", ")
    .slice(0, 500);

export const cleanEdits = (input: unknown): IPhotoEdits | null => {
  if (!input || typeof input !== "object") return null;
  const e = input as Record<string, unknown>;
  const rotate = Number(e.rotate);
  if (![0, 90, 180, 270].includes(rotate)) return null;
  if (e.crop == null) return { rotate: rotate as IPhotoEdits["rotate"] };
  const c = e.crop as Record<string, unknown>;
  const [left, top, width, height] = [c.left, c.top, c.width, c.height].map(
    Number
  );
  const ok = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1;
  if (![left, top, width, height].every(ok)) return null;
  if (width < 0.05 || height < 0.05 || left + width > 1 || top + height > 1)
    return null;
  return {
    crop: { height, left, top, width },
    rotate: rotate as IPhotoEdits["rotate"],
  };
};

// Auto-orient, cap the size and save as JPEG. sharp drops all metadata unless
// told to keep it, so the GPS location goes too (Mew 11/30). sharp's libheif
// only decodes AVIF, so iPhone HEIC goes through heic-convert first.
export const toStoredJpeg = async (raw: Buffer) => {
  const pipe = (b: Buffer) =>
    sharp(b)
      .rotate()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .jpeg({ mozjpeg: true, quality: 88 })
      .toBuffer({ resolveWithObject: true });
  let out;
  try {
    out = await pipe(raw);
  } catch {
    const jpeg = await convert({
      buffer: raw,
      format: "JPEG",
      quality: 0.92,
    });
    out = await pipe(Buffer.from(jpeg));
  }
  return { bytes: out.data, height: out.info.height, width: out.info.width };
};

// the shown photo, made from the original every time (the original is kept)
export const applyEdits = async (original: Buffer, e: IPhotoEdits) => {
  let img = sharp(original).rotate(e.rotate);
  if (e.crop) {
    const meta = await sharp(original).metadata();
    const turned = e.rotate === 90 || e.rotate === 270;
    const w = (turned ? meta.height : meta.width) ?? 0;
    const h = (turned ? meta.width : meta.height) ?? 0;
    const left = Math.round(e.crop.left * w);
    const top = Math.round(e.crop.top * h);
    img = sharp(await img.toBuffer()).extract({
      height: Math.max(1, Math.min(h - top, Math.round(e.crop.height * h))),
      left,
      top,
      width: Math.max(1, Math.min(w - left, Math.round(e.crop.width * w))),
    });
  }
  const out = await img
    .jpeg({ mozjpeg: true, quality: 88 })
    .toBuffer({ resolveWithObject: true });
  return { bytes: out.data, height: out.info.height, width: out.info.width };
};

export const photoSize = async (jpeg: Buffer) => {
  const { height = 0, width = 0 } = await sharp(jpeg).metadata();
  return { height, width };
};

export const toThumb = (jpeg: Buffer) =>
  sharp(jpeg)
    .resize(THUMB_SIDE, THUMB_SIDE, { fit: "inside" })
    .jpeg({ quality: 75 })
    .toBuffer();

export const sha256 = (b: Buffer) =>
  crypto.createHash("sha256").update(b).digest("hex");

// ---------------------------------------------------------------------------
// Storage. A ref is "drive:<file id>" or "local:<year>/<name>.jpg". Drive is on
// once PHOTOS_DRIVE_ID (a folder in a Shared Drive, or the Shared Drive itself,
// shared with the service account; service accounts can't write to My Drive)
// and GOOGLE_SA_KEY_FILE are set; until then, local disk.

const PHOTOS_DIR = process.env.PHOTOS_DIR ?? "/data/census/photos/";
const DRIVE_ID = process.env.PHOTOS_DRIVE_ID;
const KEY_FILE = process.env.GOOGLE_SA_KEY_FILE;
const DRIVE_API = "https://www.googleapis.com/drive/v3/files";

let token: { exp: number; value: string } | null = null;
const driveToken = async () => {
  if (token && token.exp > Date.now() + 60_000) return token.value;
  const key = JSON.parse(await fs.readFile(KEY_FILE ?? "", "utf8"));
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: object) =>
    Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    aud: "https://oauth2.googleapis.com/token",
    exp: now + 3600,
    iat: now,
    iss: key.client_email,
    scope: "https://www.googleapis.com/auth/drive",
  })}`;
  const sig = crypto
    .sign("RSA-SHA256", Buffer.from(unsigned), key.private_key)
    .toString("base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    body: new URLSearchParams({
      assertion: `${unsigned}.${sig}`,
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    }),
    method: "POST",
  });
  if (!res.ok) throw new Error(`Drive sign-in failed: ${res.status}`);
  const j = await res.json();
  token = { exp: Date.now() + j.expires_in * 1000, value: j.access_token };
  return token.value;
};

const drive = async (url: string, init: RequestInit = {}) => {
  const res = await fetch(url, {
    ...init,
    headers: { ...init.headers, authorization: `Bearer ${await driveToken()}` },
  });
  if (!res.ok) throw new Error(`Drive ${res.status}: ${await res.text()}`);
  return res;
};

// the Shared Drive's "{year} photos" folder, made the first time it's needed
const folders = new Map<number, string>();
const yearFolder = async (year: number) => {
  const known = folders.get(year);
  if (known) return known;
  const name = `${year} photos`;
  const q = `name = '${name}' and mimeType = 'application/vnd.google-apps.folder' and '${DRIVE_ID}' in parents and trashed = false`;
  const found = await (
    await drive(
      `${DRIVE_API}?${new URLSearchParams({
        corpora: "allDrives",
        fields: "files(id)",
        includeItemsFromAllDrives: "true",
        q,
        supportsAllDrives: "true",
      })}`
    )
  ).json();
  const id: string =
    found.files?.[0]?.id ??
    (
      await (
        await drive(`${DRIVE_API}?supportsAllDrives=true`, {
          body: JSON.stringify({
            mimeType: "application/vnd.google-apps.folder",
            name,
            parents: [DRIVE_ID],
          }),
          headers: { "content-type": "application/json" },
          method: "POST",
        })
      ).json()
    ).id;
  folders.set(year, id);
  return id;
};

export const putPhotoFile = async (year: number, bytes: Buffer) => {
  const name = `${crypto.randomUUID()}.jpg`;
  if (DRIVE_ID && KEY_FILE) {
    // resumable: multipart uploads are only for files up to 5 MB
    const start = await drive(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true",
      {
        body: JSON.stringify({ name, parents: [await yearFolder(year)] }),
        headers: {
          "content-type": "application/json",
          "x-upload-content-type": "image/jpeg",
        },
        method: "POST",
      }
    );
    const done = await drive(start.headers.get("location") ?? "", {
      body: new Uint8Array(bytes),
      headers: { "content-type": "image/jpeg" },
      method: "PUT",
    });
    return `drive:${(await done.json()).id}`;
  }
  await fs.mkdir(path.join(PHOTOS_DIR, String(year)), { recursive: true });
  await fs.writeFile(path.join(PHOTOS_DIR, String(year), name), bytes);
  return `local:${year}/${name}`;
};

export const getPhotoFile = async (ref: string) =>
  ref.startsWith("drive:")
    ? Buffer.from(
        await (
          await drive(
            `${DRIVE_API}/${ref.slice(6)}?alt=media&supportsAllDrives=true`
          )
        ).arrayBuffer()
      )
    : fs.readFile(path.join(PHOTOS_DIR, ref.slice(6)));

export const deletePhotoFile = async (ref: string) => {
  // trash, not DELETE: Content managers can't purge in a Shared Drive, and
  // Drive empties its trash after 30 days
  if (ref.startsWith("drive:"))
    await drive(`${DRIVE_API}/${ref.slice(6)}?supportsAllDrives=true`, {
      body: JSON.stringify({ trashed: true }),
      headers: { "content-type": "application/json" },
      method: "PATCH",
    });
  else await fs.rm(path.join(PHOTOS_DIR, ref.slice(6)), { force: true });
};
