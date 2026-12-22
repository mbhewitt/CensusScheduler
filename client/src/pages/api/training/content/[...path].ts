import { createReadStream } from "node:fs";
import path from "node:path";
import { pipeline } from "node:stream/promises";

import type { NextApiRequest, NextApiResponse } from "next";

import {
  findMedia,
  isDocPath,
  isMediaPath,
  MIME,
  readDoc,
} from "@/lib/trainingStore";

export const config = { api: { responseLimit: false } };

// GET /training/{index.json, courses/…, assets/…, guides/…}, rewritten here by
// next.config.ts (#978): the store first, else the bundled file. Public at
// those URLs, like the files are (middleware allowlists them). The route's own
// address serves nothing, so it is never a way around rules set on /training/.
// Answer keys are not reachable from here.
const content = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const rel = [req.query.path ?? []].flat().join("/");
  const notFound = () =>
    res.status(404).json({ statusCode: 404, message: "Not found" });
  // req.url is the address that was asked for, not the rewritten one
  if (!req.url?.startsWith("/training/")) return notFound();
  // revalidated every time, as the static files were; never a shared cache's
  res.setHeader("Cache-Control", "private, no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (isDocPath(rel)) {
    const body = await readDoc(rel);
    if (body === null) return notFound();
    res.setHeader("Content-Type", "application/json; charset=UTF-8");
    return res.status(200).send(body); // Next adds the ETag and answers 304
  }

  const media = isMediaPath(rel) ? await findMedia(rel) : null;
  if (!media) return notFound();
  res.setHeader(
    "Content-Type",
    MIME[path.extname(rel).toLowerCase()] ?? "application/octet-stream"
  );
  res.setHeader("ETag", media.etag);
  res.setHeader("Accept-Ranges", "bytes");
  if (req.headers["if-none-match"] === media.etag) return res.status(304).end();

  // byte ranges: audio players seek with them (Safari won't play without)
  let start = 0;
  let end = media.size - 1;
  const [, from, to] =
    /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "") ?? [];
  if (from || to) {
    if (from) {
      start = Number(from);
      if (to) end = Math.min(Number(to), end);
    } else {
      start = Math.max(0, media.size - Number(to));
    }
    if (start > end) {
      res.setHeader("Content-Range", `bytes */${media.size}`);
      return res.status(416).end();
    }
    res.status(206);
    res.setHeader("Content-Range", `bytes ${start}-${end}/${media.size}`);
  }
  res.setHeader("Content-Length", end - start + 1);
  if (req.method === "HEAD" || end < start) return res.end();
  // a player that stops listening closes the response mid-stream
  await pipeline(createReadStream(media.file, { end, start }), res).catch(() =>
    res.destroy()
  );
};

export default content;
