import type { RowDataPacket } from "mysql2";

import { NOW_PT } from "@/lib/content";
import { holds } from "@/lib/exclusions";
import type { IForm } from "@/lib/forms";

export const FORM_COLS = `f.form_id, f.slug, f.year, f.title, f.intro, f.questions,
  f.status, f.opens_at, f.closes_at, f.invite_role_id, f.hidden_role_id,
  (f.status = 'published'
    AND (f.opens_at IS NULL OR f.opens_at <= ${NOW_PT})
    AND (f.closes_at IS NULL OR f.closes_at > ${NOW_PT})) AS is_open`;

// MariaDB JSON is LONGTEXT, so mysql2 hands it back as a string
// SQL: may volunteer `who` (an integer) see form `f`? Invite-only forms need
// the invite role; the hidden role (e.g. NoCamping) always wins (#848).
export const canSeeSql = (who: number) => {
  const id = String(Math.trunc(who));
  return `((f.invite_role_id IS NULL OR ${holds("f.invite_role_id", id)})
    AND (f.hidden_role_id IS NULL OR NOT ${holds("f.hidden_role_id", id)}))`;
};

export const parseJson = <T>(v: unknown, fallback: T): T =>
  typeof v === "string" ? (JSON.parse(v) as T) : ((v as T) ?? fallback);

export const toForm = (r: RowDataPacket): IForm => ({
  closesAt: r.closes_at,
  formId: r.form_id,
  hiddenRoleId: r.hidden_role_id ?? null,
  inviteRoleId: r.invite_role_id ?? null,
  intro: r.intro ?? "",
  isOpen: Boolean(r.is_open),
  opensAt: r.opens_at,
  questions: parseJson(r.questions, []),
  slug: r.slug,
  status: r.status,
  ...(r.submitted_at !== undefined && { submittedAt: r.submitted_at }),
  title: r.title,
  year: r.year,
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
