import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { helpHtml } from "@/help/markdown";
import { selectTopics } from "@/help/select";
import { helpViewer, publishedHelp, slugOf } from "@/help/server";
import { TOPICS } from "@/help/topics";
import type { IResHelp } from "@/help/types";
import { pool } from "lib/database";

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

// GET /api/help?path=&dialog=&narrow=1  the help for where the reader is
// GET /api/help?topic=<id>              one topic, followed from a link
// GET /api/help                         everything they may read (/help, print)
// Public: signed-out people get help too. What comes back is filtered here
// with the app's own checks, so restricted text never reaches the browser.
const help = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const path = text(req.query.path);
  const dialog = text(req.query.dialog);
  const topic = text(req.query.topic);
  const shift = /^\/shifts\/(\d+)\/volunteers$/.exec(path);
  const { facts, me } = await helpViewer(req, {
    narrow: req.query.narrow === "1",
    shiftTimesId: shift ? Number(shift[1]) : undefined,
  });
  const stored = await publishedHelp();
  const editor = facts.has("content-editor");

  // whose page this is, when it is not the reader's own
  let otherRecord: null | string = null;
  const other = /^\/volunteers\/(\d+)\/(info|account)$/.exec(path);
  if (other && Number(other[1]) !== me && facts.has("admin")) {
    const [[row]] = await pool.query<RowDataPacket[]>(
      "SELECT playa_name, world_name FROM op_volunteers WHERE shiftboard_id = ?",
      [Number(other[1])]
    );
    if (row) otherRecord = `${row.playa_name} "${row.world_name}"`;
  }
  if (otherRecord) facts.add("record:other");

  const chosen = selectTopics(TOPICS, facts, { dialog, path, topic });
  const readable = new Map(
    selectTopics(TOPICS, facts, {}).map((t) => [t.id, t.title])
  );
  const body: IResHelp = {
    otherRecord,
    topics: chosen.map((t) => ({
      blocks: t.blocks.map((b) => {
        const slug = slugOf(t.id, b.id);
        const builtInHtml = helpHtml(b.md);
        return {
          html: stored.get(slug) ?? builtInHtml,
          slug,
          ...(editor ? { builtInHtml } : {}),
        };
      }),
      id: t.id,
      related: (t.related ?? []).flatMap((id) => {
        const title = readable.get(id);
        return title ? [{ id, title }] : [];
      }),
      task: t.task,
      title: t.title,
    })),
  };
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(body);
};

export default help;
