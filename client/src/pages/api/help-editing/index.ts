import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actorLabel } from "@/lib/actor";
import { sanitizeContent } from "@/lib/content";
import { brokenLinks, helpState } from "@/lib/help.logic";
import { helpEntries, helpTopics } from "@/lib/helpIndex";
import { withContentEditor } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// GET /api/help-editing: every help section and what state its words are in.
// Published sections that no release text points at any more (a renamed or
// removed section) are listed too, so a person's words never just vanish.
const helpEditing = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.slug, c.html, c.base_html, c.is_draft, c.valid_from,
       c.changed_by, v.playa_name, c.published_by, p.playa_name AS publisher
     FROM op_content c
     LEFT JOIN op_volunteers v ON v.shiftboard_id = c.changed_by
     LEFT JOIN op_volunteers p ON p.shiftboard_id = c.published_by
     WHERE c.slug LIKE 'help.%' AND c.valid_to IS NULL ORDER BY c.id`
  );
  const version = (r: RowDataPacket) => ({
    baseHtml: r.base_html as null | string,
    changedBy:
      r.changed_by == null ? null : actorLabel(r.changed_by, r.playa_name),
    html: sanitizeContent(r.html),
    publishedBy:
      r.published_by == null ? null : actorLabel(r.published_by, r.publisher),
    savedAt: r.valid_from as string,
  });
  const live = new Map<string, ReturnType<typeof version>>();
  const draft = new Map<string, ReturnType<typeof version>>();
  for (const r of rows) (r.is_draft ? draft : live).set(r.slug, version(r));

  const topics = helpTopics();
  const entries = helpEntries();
  const known = new Set(entries.map((e) => e.slug));
  const orphans = [...new Set([...live.keys(), ...draft.keys()])]
    .filter((slug) => !known.has(slug))
    .map((slug) => ({
      builtin: "",
      seenBy: "Nobody: the app no longer shows this section",
      slug,
      title: slug,
      topic: "",
      topicTitle: "",
      when: undefined,
      who: undefined,
    }));

  return res.status(200).json(
    [...entries, ...orphans].map((e) => {
      const published = live.get(e.slug) ?? null;
      const open = draft.get(e.slug) ?? null;
      return {
        brokenLinks: brokenLinks(
          [published?.html, open?.html].join(""),
          topics
        ),
        builtin: e.builtin,
        draft: open,
        isOrphan: !known.has(e.slug),
        published,
        seenBy: e.seenBy,
        slug: e.slug,
        state: helpState(e.builtin, published),
        title: e.title,
        topic: e.topic,
        topicTitle: e.topicTitle,
        when: e.when,
        who: e.who,
      };
    })
  );
};

export default withContentEditor(helpEditing);
