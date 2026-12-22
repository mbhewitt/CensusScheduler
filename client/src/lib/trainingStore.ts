// Server-only. Course content in the database and a media directory (#978), so
// it need not live in this repository. What a page shows, first match wins:
// a published in-app edit (op_content, laid over the page by EditableContent)
// → this store → the file in the repository.
// Loaded and snapshotted by scripts/training-content.ts.
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import type { RowDataPacket } from "mysql2";

import { pool } from "lib/database";

export const TRAINING_DIR = path.join(process.cwd(), "public", "training");
export const KEYS_DIR = path.join(process.cwd(), "src", "lib");
// { courseSlug: { questionId: … } }, server only. The first is the answer key;
// trainingWhy.json (explanations) is carried the same way when it is there.
export const KEY_FILES = ["trainingAnswers.json", "trainingWhy.json"];

export const MIME: Record<string, string> = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".webp": "image/webp",
};

export const isDocPath = (rel: string) =>
  /^(index\.json|courses\/[a-z0-9-]{1,64}\.json)$/.test(rel);
export const isMediaPath = (rel: string) =>
  /^(assets|guides)\/[^./\\\0][^/\\\0]*$/.test(rel);

export const mediaFile = (sha256: string, rel: string) =>
  path.join(
    process.env.TRAINING_MEDIA_DIR || "/data/census/training/",
    sha256 + path.extname(rel).toLowerCase()
  );

// A stored row, or null. A database that can't answer (or one without the
// migration yet) falls back to the bundled file.
const storedRow = async (table: string, column: string, rel: string) => {
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ${column} AS v FROM ${table} WHERE path = ?`,
      [rel]
    );
    return (rows[0]?.v as string | undefined) ?? null;
  } catch (err) {
    console.error(
      `[training] ${table} unavailable, using the bundled file:`,
      (err as Error).message
    );
    return null;
  }
};

const fileText = (dir: string, rel: string) =>
  readFile(path.join(dir, rel), "utf8").catch(() => null);

export const readDoc = async (rel: string) =>
  (await storedRow("op_training_docs", "body", rel)) ??
  fileText(TRAINING_DIR, rel);

// One course's answer key. Per course, so a course that is only in the
// bundled file can still be passed after the others are loaded.
// Server-only: no route may serve this.
export const readAnswerKey = async (
  slug: string
): Promise<Record<string, number>> => {
  const file = KEY_FILES[0];
  const stored = await storedRow("op_training_keys", "body", file);
  return (
    (stored && JSON.parse(stored)[slug]) ??
    JSON.parse((await fileText(KEYS_DIR, file)) ?? "{}")[slug] ??
    {}
  );
};

const fileInfo = async (file: string) => {
  const s = await stat(file).catch(() => null);
  return s?.isFile() ? s : null;
};

// Where a media file's bytes are: the store, else the bundled copy.
export const findMedia = async (rel: string) => {
  const sha256 = await storedRow("op_training_media", "sha256", rel);
  if (sha256) {
    const file = mediaFile(sha256, rel);
    const s = await fileInfo(file);
    if (s) return { etag: `"${sha256}"`, file, size: s.size };
    console.error(`[training] ${rel} is loaded but ${file} is missing`);
  }
  const file = path.join(TRAINING_DIR, rel);
  const s = await fileInfo(file);
  if (!s) return null;
  const etag = `W/"${s.size.toString(16)}-${Math.floor(s.mtimeMs).toString(16)}"`;
  return { etag, file, size: s.size };
};
