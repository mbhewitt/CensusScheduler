import fs from "node:fs";
import path from "node:path";

// #620 part 2: every app write to a system-versioned table must stamp
// changed_by, so row history records who. Static scan of the app source
// (covers pool.query, execute and transaction connections alike).
export const VERSIONED = [
  "op_dates",
  "op_form_decisions",
  "op_form_responses",
  "op_forms",
  "op_position_trainings",
  "op_position_type",
  "op_qr_codes",
  "op_role_grant_roster",
  "op_roles",
  "op_sap_offbook",
  "op_saps",
  "op_shift_category",
  "op_shift_name",
  "op_shift_position",
  "op_shift_release",
  "op_shift_time_position",
  "op_shift_times",
  "op_training_docs",
  "op_training_keys",
  "op_training_media",
  "op_trainings",
  "op_volunteer_roles",
  "op_volunteer_shifts",
  "op_volunteers",
];
const WRITE = new RegExp(
  `\\b(INSERT(?:\\s+IGNORE)?\\s+INTO|UPDATE|DELETE\\s+FROM)\\s+\`?(${VERSIONED.join("|")})\\b`,
  "i"
);
// string and template literals (template ${...} may nest one level)
const LITERAL =
  /`(?:\\[\s\S]|\$\{(?:[^{}]|\{[^{}]*\})*\}|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g;

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return walk(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });

export const findUnstampedWrites = (srcDir: string) => {
  const misses: string[] = [];
  for (const file of walk(srcDir)) {
    const text = fs.readFileSync(file, "utf8");
    for (const m of text.matchAll(LITERAL)) {
      const lit = m[0];
      const w = WRITE.exec(lit);
      if (!w) continue;
      // DELETE: the row's last version must be stamped first, so look for an
      // UPDATE … changed_by on the same table just before it.
      const ok = /^DELETE/i.test(w[1])
        ? new RegExp(`UPDATE\\s+\`?${w[2]}\\b[\\s\\S]*changed_by`, "i").test(
            text.slice(Math.max(0, m.index! - 600), m.index)
          )
        : /\bchanged_by\b/.test(lit) &&
          // an upsert's UPDATE branch must re-stamp too
          !/ON DUPLICATE KEY UPDATE(?![\s\S]*\bchanged_by\b)/i.test(lit);
      if (!ok) {
        const line = text.slice(0, m.index).split("\n").length;
        misses.push(`${path.relative(srcDir, file)}:${line} ${w[1]} ${w[2]}`);
      }
    }
  }
  return misses;
};
