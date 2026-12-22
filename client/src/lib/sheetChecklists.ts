import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";

import { htmlToText } from "@/utils/richText";

// Shift-sheet checklists (#795 4d): built-in lists below; each is editable
// copy "sheet.checklist.<category>" (a bulleted list, one item per bullet),
// edited on /shared-text and printed once published.
// legacy: bm_randomtext version=0 (*Checklist rows), 2025 wording
export const CHECKLISTS: Record<string, string[]> = {
  "Gate Sampling": [
    "Verify sufficient supplies",
    "Check out radios",
    "Check volunteers in",
    "Verify all volunteers have Census badges (plus water, sunblock, etc.)",
    "Go over script and forms with volunteers en route",
    "Radio lighthouse at greeters",
    "Radio Gate that samplers will be on the road for 1.5 hours",
    "Turn light towers on (if night shift)",
    "Deploy delineators and signs (if needed)",
    "Calculate interval number",
    "Pass out sampling bags by lane number",
    "Coach volunteers, give breaks and self-care reminders",
    "Assist in organizing data as needed at end of shift",
    "Collect and double label data envelopes",
    "Zero counters after recording counts on labels & page 1",
    "Collect sampling bags (ensuring no completed forms are inside)",
    "Turn off light towers (if night shift)",
    "Radio lighthouse before returning to greeters",
    "Return to Census Lab",
    "Thank your volunteers!",
    "Note volunteer performance on shift roster",
    "Straighten DataBeast for next shift",
    "Return data envelopes, and Shift Lead binder to office",
    "Check in radios",
  ],
  "Airport Sampling": [
    "Verify sufficient supplies",
    "Check out radio",
    "Check volunteers in with tablet",
    "Upon arrival to Airport 'terminal area' introduce the Census team to Airport staff (Say: Slayer knows we are here for surveying at our desks, we'll be here approx. 1.5 hours)",
    "Obtain wristbands, if required (see notes)",
    "Begin sampling",
    "Coach volunteers, give breaks and self-care reminders",
    "End sampling - collect all sampling forms",
    "Double-label data collection envelope",
    "Reorder index cards for the next shift",
    "Zero counter if used after recording counts on roster and envelope",
    "Return to Census Lab",
    "Thank your volunteers!",
    "De-MOOP (MOOP: Matter Out Of Place) and unload transport vehicle",
    "Note volunteer performance on shift roster",
    "Return data envelope, sampling bag, and Shift Lead Binder to office",
    "Check in radio",
  ],
  "Data Entry": [
    "Check volunteers in",
    "Explain the four critical rules",
    "Train your wizzes",
    "Initial spot-checks",
    "Self-care reminders",
    "Additional spot-checks",
    "Take notes on Wiz performance",
    "Take notes on any form anomalies",
    "Collect & check completed envelopes",
    "Label and store completed envelopes",
    "Distribute swag and thank volunteers",
  ],
  "Lab Host": [
    "Verify sufficient meal pogs",
    "Verify sufficient supplies & Gather materials in office container or Lockers",
    "TABLET, Stickers, Information resources, Umbrellas, ID stamp",
    "Check out RADIO",
    "Radio Outreach Coordinator.",
    "Check volunteers in",
    "Confirm minimum number of Hosts. (2)",
    "Introductions, Review plan for your shift, Assign roles.",
    "Verify all volunteers have Lab coat, water, sunblock, umbrella, etc.",
    "Give Tour of Lab",
    "Coach volunteers, give breaks, rotate roles and give self-care reminders",
    "3-5PM DATA BASH",
    "5:30PM De-MOOP (MOOP: Matter Out Of Place), Clean-up and Organize Lab",
    "6:00PM Commissary",
    "Thank your volunteers!",
    "Note volunteer performance on roster",
    "Return Shift Lead binder & Tablet(s) to office",
    "Check in radio",
  ],
  "Pop Up Lab Host": [
    "Verify sufficient supplies & Gather materials in DataBeast drawers",
    "TABLET, Stickers, Information resources, Umbrellas, ID Stamp",
    "Check out RADIO",
    "Radio Outreach Coordinator.",
    "Check volunteers in",
    "Confirm minimum number of Hosts (3).",
    "Introductions, Review plan for your shift, Assign roles.",
    "Verify all volunteers have Lab coat, water, sunblock, umbrella, etc.",
    "Assign volunteer to ride with Driver as the spotter & radio communicator",
    "Coach volunteers, give breaks, rotate roles and give self-care reminders",
    "Return to Lab 30min before shift end",
    "De-MOOP (MOOP: Matter Out Of Place)",
    "Organize & Store supplies on DataBeast for next shift",
    "Thank your volunteers!",
    "Note volunteer performance on shift roster",
    "Return Shift Lead binder to office",
    "Check in radio",
  ],
};

export const checklistSlug = (category: string) =>
  `sheet.checklist.${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

export const checklistHtml = (items: string[]) =>
  `<ul>${items.map((i) => `<li><p>${i.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p></li>`).join("")}</ul>`;

// built-in lists with the published versions laid over them
export const loadChecklists = async (pool: Pool) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT slug, html FROM op_content WHERE slug LIKE 'sheet.checklist.%' AND valid_to IS NULL AND NOT is_draft"
  );
  const saved = new Map(rows.map((r) => [String(r.slug), String(r.html)]));
  return Object.fromEntries(
    Object.entries(CHECKLISTS).map(([category, items]) => {
      const html = saved.get(checklistSlug(category));
      if (html === undefined) return [category, items];
      return [
        category,
        htmlToText(html)
          .split("\n")
          .map((l) => l.replace(/^- /, "").trim())
          .filter(Boolean),
      ];
    })
  ) as Record<string, string[]>;
};
