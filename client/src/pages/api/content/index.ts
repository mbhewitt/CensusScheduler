import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isContentEditor } from "@/lib/authz";
import { canReadCopy, type CopyReader, sanitizeContent } from "@/lib/content";
import { unlinkBroken } from "@/lib/help.logic";
import { helpTopics } from "@/lib/helpIndex";
import { readSessionFromRequest } from "@/lib/session";
import { pool } from "lib/database";

// GET /api/content → { [slug]: { id, html } } for the live (published) copy the
// reader's pages use; drafts never show here. HTML is sanitized again on the
// way out, not only on save. Help can be for some readers only, so its one
// reading path is /api/help, which filters by audience; here only editors get
// it, to edit it (#440).
// Public (middleware allowlist): signed-out Home renders this copy too.
const content = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const session = await readSessionFromRequest(req);
  const reader: CopyReader = !session
    ? "anyone"
    : (await isContentEditor(session.shiftboardId))
      ? "editor"
      : "signed_in";
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT id, slug, html FROM op_content
     WHERE valid_to IS NULL AND NOT is_draft`
  );
  const topics = helpTopics();
  return res.status(200).json(
    Object.fromEntries(
      rows
        .filter((r) => canReadCopy(r.slug, reader))
        .map((r) => [
          r.slug,
          { html: unlinkBroken(sanitizeContent(r.html), topics), id: r.id },
        ])
    )
  );
};

export default content;
