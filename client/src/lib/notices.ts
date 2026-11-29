// Shift notices (#882), client-safe (no DB import): a notice's text is op_content slug notice.<tag>; a tag
// sits on a shift time, shift type, category or position (op_notice_tags).
export const NOTICE_TAG_RE = /^[a-z0-9][a-z0-9-]{0,49}$/;
export const NOTICE_KINDS = ["category", "position", "time", "type"] as const;
export type NoticeKind = (typeof NOTICE_KINDS)[number];
export interface INotice {
  html: string;
  tag: string;
}

// Matches tags (alias t) on the time / type / category / position given as
// SQL expressions; NOTICE_TEXT_JOIN adds each tag's current text (alias c).
export const noticeMatchSql = (
  time: string,
  type: string,
  category: string,
  position: string
) => `((t.kind = 'time' AND t.target_id = ${time})
    OR (t.kind = 'type' AND t.target_id = ${type})
    OR (t.kind = 'category' AND t.target_id = ${category})
    OR (t.kind = 'position' AND t.target_id = ${position}))`;
export const NOTICE_TEXT_JOIN = `JOIN op_content c
    ON c.slug = CONCAT('notice.', t.tag) AND c.valid_to IS NULL`;
