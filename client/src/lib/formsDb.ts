import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import type { IForm } from "@/lib/forms";

export const FORM_COLS = `f.form_id, f.slug, f.year, f.title, f.intro, f.questions, f.decisions,
  f.status, f.opens_at, f.closes_at, f.invite_role_ids, f.hidden_role_ids, f.results_role_ids,
  (f.status = 'published'
    AND (f.opens_at IS NULL OR f.opens_at <= ${NOW_PT})
    AND (f.closes_at IS NULL OR f.closes_at > ${NOW_PT})) AS is_open`;

// MariaDB JSON is LONGTEXT, so mysql2 hands it back as a string
// SQL: does `who` (a column or integer) hold any role in JSON list `listCol`?
// NULL / [] lists count as "no limit" in canSeeSql, not here.
export const holdsAnySql = (listCol: string, who: string) =>
  `EXISTS (SELECT 1 FROM op_volunteer_roles lvr
     WHERE lvr.shiftboard_id = ${who} AND lvr.remove_role = false
       AND JSON_CONTAINS(${listCol}, CAST(lvr.role_id AS CHAR)))`;
const noLimit = (listCol: string) => `COALESCE(JSON_LENGTH(${listCol}), 0) = 0`;

// SQL: may volunteer `who` (an integer) see form `f`? Invite-only forms need
// any invite role; any hidden role (e.g. NoCamping) always wins (#848).
export const canSeeSql = (who: number) => {
  const id = String(Math.trunc(who));
  return `((${noLimit("f.invite_role_ids")} OR ${holdsAnySql("f.invite_role_ids", id)})
    AND (${noLimit("f.hidden_role_ids")} OR NOT ${holdsAnySql("f.hidden_role_ids", id)}))`;
};

export const parseJson = <T>(v: unknown, fallback: T): T =>
  typeof v === "string" ? (JSON.parse(v) as T) : ((v as T) ?? fallback);

export const toForm = (r: RowDataPacket): IForm => ({
  closesAt: r.closes_at,
  decisions: parseJson(r.decisions, null) ?? [],
  formId: r.form_id,
  hiddenRoleIds: parseJson<number[] | null>(r.hidden_role_ids, null) ?? [],
  inviteRoleIds: parseJson<number[] | null>(r.invite_role_ids, null) ?? [],
  intro: r.intro ?? "",
  isOpen: Boolean(r.is_open),
  opensAt: r.opens_at,
  questions: parseJson(r.questions, []),
  resultsRoleIds: parseJson<number[] | null>(r.results_role_ids, null) ?? [],
  slug: r.slug,
  status: r.status,
  ...(r.submitted_at !== undefined && { submittedAt: r.submitted_at }),
  title: r.title,
  year: r.year,
});

// The form as someone filling it in gets it.
export const fillerView = (f: IForm): IForm => ({
  ...f,
  decisions: [],
  hiddenRoleIds: [],
  inviteRoleIds: [],
  // (#961 adds per-question lists)
  questions: f.questions.map((q) => ({ ...q, hiddenRoleIds: undefined })),
  resultsRoleIds: [],
});

export const parseBody = (body: unknown): Record<string, unknown> => {
  try {
    return typeof body === "string"
      ? JSON.parse(body || "{}")
      : ((body ?? {}) as Record<string, unknown>);
  } catch {
    return {};
  }
};
