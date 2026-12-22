import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";

import { CONTACT_RECIPIENTS } from "@/constants";
import { htmlToText } from "@/utils/richText";

// Shared facts (#795 4c, Mew 2026-11-29): short text used in more than one
// place, edited once on /shared-text (draft → publish like the rest of the copy).
// Each medium has its own survey link (tracked links), and one published
// empty falls back to the general link, so one link everywhere works too
// (Mew: "support either").
export const FACTS = [
  {
    label: "Survey link (general)",
    slug: "fact.survey.link",
    value: "https://census.burningman.org",
  },
  {
    fallback: "fact.survey.link",
    label: "Survey link in the reminder calendar files",
    slug: "fact.survey.link.calendar",
    value: "https://survey.alchemer.com/s3/8942700/newsletter-cal",
  },
  {
    fallback: "fact.survey.link",
    label: "Survey link on new QR codes",
    slug: "fact.survey.link.qr",
    value: "https://census.burningman.org",
  },
  {
    fallback: "fact.survey.link",
    label: "Survey address printed on volunteer labels",
    slug: "fact.survey.link.label",
    value: "census.burningman.org",
  },
  // Reports page links out (#327, #139). Published empty = the link is hidden.
  {
    label: "Reports page: Census Report Archive",
    slug: "fact.reports.archive.link",
    value: "https://brc-census.github.io/reports/",
  },
  {
    label: "Reports page: Census Journal Explorer",
    slug: "fact.reports.explorer.link",
    value: "https://hemispheres.shinyapps.io/CensusApp/",
  },
  // Contact form forwards (#907 4c): comma-separated addresses per To option.
  // Published empty = that option stops emailing (the message is still saved).
  ...(
    [
      ["App Help/Feedback", "fact.contact.app-help-feedback"],
      ["Census Manager", "fact.contact.census-manager"],
      ["Data Nerds", "fact.contact.data-nerds"],
      ["Volunteer Coordinator", "fact.contact.volunteer-coordinator"],
    ] as const
  ).map(([to, slug]) => ({
    label: `Contact form: ${to}`,
    slug,
    to,
    value: CONTACT_RECIPIENTS[to],
  })),
] as const;

export type FactSlug = (typeof FACTS)[number]["slug"];

// published html by slug → the fact's text
export const factFrom = (
  saved: Record<string, string | undefined>,
  slug: FactSlug
): string => {
  const fact = FACTS.find((f) => f.slug === slug)!;
  const own = saved[slug] === undefined ? fact.value : htmlToText(saved[slug]);
  if (own) return own;
  return "fallback" in fact ? factFrom(saved, fact.fallback) : "";
};

const REPORT_LINKS = [
  {
    lead: "Looking for older reports? Visit the",
    name: "Census Report Archive",
    slug: "fact.reports.archive.link",
  },
  {
    lead: "To explore on your own, try the",
    name: "Census Journal Explorer",
    slug: "fact.reports.explorer.link",
  },
] as const;

// the Reports page links to show: web addresses only, empty ones hidden
export const reportLinks = (saved: Record<string, string | undefined>) =>
  REPORT_LINKS.map((l) => ({ ...l, href: factFrom(saved, l.slug) })).filter(
    (l) => /^https?:\/\//i.test(l.href)
  );

export const getFact = async (pool: Pool, slug: FactSlug) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT slug, html FROM op_content WHERE slug LIKE 'fact.%' AND valid_to IS NULL AND NOT is_draft"
  );
  return factFrom(Object.fromEntries(rows.map((r) => [r.slug, r.html])), slug);
};
