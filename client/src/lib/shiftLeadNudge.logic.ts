// Pure decision + content logic for the shift-lead nudge. NO db/mail imports so
// it's trivially unit-testable. See shiftLeadNudge.ts for the I/O runner.
//
// checked_in (#840): 1 = checked in, 0 = not checked in.

const NOT_CHECKED_IN_RATE = 0.3; // >30% of non-leads not checked in fires (B)
const COORDINATOR_EMAIL =
  process.env.NUDGE_COORDINATOR_EMAIL ??
  "censusvolunteercoordinators@burningman.org";
const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

export { COORDINATOR_EMAIL };

export interface NonLead {
  playaName: string;
  worldName: string;
  checkedIn: boolean;
  reviewed: boolean;
  csp: number; // sap_points of the position they signed up for
}

export interface ShiftAgg {
  id: number;
  name: string;
  date: string | null;
  time: string; // "HH:MM-HH:MM"
  leadEmails: string[]; // dedup'd, non-empty emails of the shift's leads
  nonLeads: NonLead[];
}

export interface ShiftEval {
  condA: boolean; // someone checked in but not reviewed
  condB: boolean; // >30% of non-leads not checked in
  shouldNudge: boolean;
  unreviewed: NonLead[];
  notCheckedInCount: number;
  total: number;
  pctCheckedIn: number;
}

// Only non-leads in a csp>0 position count (Mew 2026-10-01: "this email should
// only apply to csp>0"). A 0-point position earns nothing, so chasing its
// check-in/review is pure noise: off-playa meetings and trainings, and the big
// public positions on real shifts (Art Tour 28 slots, Welcome Party 50, DataBash
// 50) which otherwise pad "N unreviewed" and drag the check-in % down.
// Deliberately filtered HERE and not in the runner's SQL: lead positions can
// themselves be csp=0 (Gate Sampling Lead), so filtering rows in the query would
// drop the lead and silently redirect the nudge to the coordinator list.
export function evaluateShift(agg: ShiftAgg): ShiftEval {
  const scored = agg.nonLeads.filter((v) => v.csp > 0);
  const total = scored.length;
  const unreviewed = scored.filter((v) => v.checkedIn && !v.reviewed);
  const notCheckedInCount = scored.filter((v) => !v.checkedIn).length;
  const condA = unreviewed.length > 0;
  const notRate = total > 0 ? notCheckedInCount / total : 0;
  const condB = total > 0 && notRate > NOT_CHECKED_IN_RATE;
  const pctCheckedIn = total > 0 ? Math.round((1 - notRate) * 100) : 0;
  return {
    condA,
    condB,
    shouldNudge: condA || condB,
    unreviewed,
    notCheckedInCount,
    total,
    pctCheckedIn,
  };
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Builds the nudge email subject + text/html for a qualifying shift.
export function buildNudgeEmail(agg: ShiftAgg, ev: ShiftEval) {
  const when = `${agg.date ?? ""} ${agg.time}`.trim();
  const link = `${APP_BASE_URL}/shifts/${agg.id}/volunteers`;
  const subject = `Census · Wrap-up needed — ${agg.name} (${when})`;

  const textLines: string[] = [
    `Your shift "${agg.name}" (${when}) ended about an hour ago. While it's fresh:`,
    "",
  ];
  const htmlParts: string[] = [
    `<p>Your shift <strong>${esc(agg.name)}</strong> (${esc(when)}) ended about an hour ago. While it's fresh:</p>`,
  ];

  if (ev.condA) {
    const names = ev.unreviewed.map((v) => `${v.playaName} "${v.worldName}"`);
    textLines.push(
      `${names.length} checked in but not reviewed yet — please add a quick rating/notes:`,
      ...names.map((n) => `  - ${n}`),
      ""
    );
    htmlParts.push(
      `<p><strong>${names.length} checked in but not reviewed yet</strong> — please add a quick rating/notes:</p><ul>${names
        .map((n) => `<li>${esc(n)}</li>`)
        .join("")}</ul>`
    );
  }
  if (ev.condB) {
    const checkedIn = ev.total - ev.notCheckedInCount;
    textLines.push(
      `Only ${ev.pctCheckedIn}% were checked in (${checkedIn} of ${ev.total}). Please check people in and review them.`,
      ""
    );
    htmlParts.push(
      `<p><strong>Only ${ev.pctCheckedIn}% were checked in</strong> (${checkedIn} of ${ev.total}). Please check people in and review them.</p>`
    );
  }

  // the reasons alone, for the editable email.lead-nudge template (#795)
  const details = textLines.slice(2).join("\n").trim();
  textLines.push(`Open the shift: ${link}`, "", "Thanks for leading! — Black Rock City Census");
  htmlParts.push(
    `<p><a href="${link}">Open the shift</a></p><p>Thanks for leading!<br/>— Black Rock City Census</p>`
  );

  return {
    subject,
    bodyText: textLines.join("\n"),
    bodyHtml: htmlParts.join(""),
    details,
    link,
    when,
  };
}

export interface ShiftLine {
  agg: ShiftAgg;
  ev: ShiftEval;
}

// One-time catch-up: a single email summarizing every shift that needs wrap-up
// for one recipient (a lead across their shifts, or coordinators for the
// leadless pile). One line per shift with its reason + link.
export function buildConsolidatedEmail(
  isCoordinator: boolean,
  lines: ShiftLine[]
) {
  const subject = `Census · ${lines.length} shift${lines.length === 1 ? "" : "s"} need wrap-up`;
  const intro = isCoordinator
    ? "These shifts (no assigned lead) need wrapping up while it's fresh:"
    : "These shifts you led need wrapping up while it's fresh:";

  const textLines: string[] = [intro, ""];
  const htmlItems: string[] = [];
  for (const { agg, ev } of lines) {
    const when = `${agg.date ?? ""} ${agg.time}`.trim();
    const link = `${APP_BASE_URL}/shifts/${agg.id}/volunteers`;
    const reasons: string[] = [];
    if (ev.condA) reasons.push(`${ev.unreviewed.length} not reviewed`);
    if (ev.condB) reasons.push(`${ev.pctCheckedIn}% checked in`);
    const reasonStr = reasons.join(", ");
    textLines.push(`- ${agg.name} (${when}) — ${reasonStr}`, `    ${link}`);
    htmlItems.push(
      `<li><strong>${esc(agg.name)}</strong> (${esc(when)}) — ${esc(reasonStr)} · <a href="${link}">open</a></li>`
    );
  }
  textLines.push("", "Thanks! — Black Rock City Census");
  const bodyHtml =
    `<p>${esc(intro)}</p><ul>${htmlItems.join("")}</ul><p>Thanks!<br/>— Black Rock City Census</p>`;
  return { subject, bodyText: textLines.join("\n"), bodyHtml };
}
