import type { NextApiRequest } from "next";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

import { NO_NOTIFY_HEADER } from "@/lib/drafts";
import { emailText } from "@/lib/emailTemplates";
import { htmlToText } from "@/utils/richText";
import { pool } from "lib/database";
import { enqueueEmail } from "lib/mail";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";
const CATEGORY = "description-change";
// changes published within this window of the first one share its email
const HOLD_MINUTES = 15;

// formatting alone is not a change
const words = (html: string | null) =>
  htmlToText(html ?? "")
    .replace(/\s+/g, " ")
    .trim();

// adds the lines an already-queued email does not have, after its last bullet
const withLines = (body: string, lines: string[]) => {
  const out = body.split("\n");
  const last = out.map((l) => l.includes("• ")).lastIndexOf(true);
  if (last < 0) return body;
  out.splice(last + 1, 0, ...lines.filter((l) => !body.includes(l)));
  return out.join("\n");
};

// #421: a shift type's or position's description changed. Email everyone signed
// up for an upcoming shift that carries it, one email per person.
export async function notifyDescriptionChange(
  req: NextApiRequest,
  target: { shiftNameId: string } | { positionTypeId: string },
  before: string | null,
  after: string | null
): Promise<void> {
  if (req.headers[NO_NOTIFY_HEADER] || words(before) === words(after)) return;

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT v.shiftboard_id, v.email, v.playa_name, sn.shift_name, pt.position,
       DATE_FORMAT(st.start_time, '%a %b %e %H:%i') AS starts
     FROM op_volunteer_shifts AS vs
     JOIN op_shift_time_position AS stp
       ON stp.time_position_id = vs.time_position_id AND stp.remove_time_position = false
     JOIN op_shift_times AS st
       ON st.shift_times_id = stp.shift_times_id AND st.remove_shift_time = false
       AND st.canceled = false
     JOIN op_shift_name AS sn
       ON sn.shift_name_id = st.shift_name_id AND sn.delete_shift = false
     JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
     JOIN op_volunteers AS v
       ON v.shiftboard_id = vs.shiftboard_id AND v.delete_volunteer = false
     WHERE vs.remove_shift = false AND v.email <> ''
       AND st.start_time > CONVERT_TZ(NOW(), 'UTC', 'America/Los_Angeles')
       AND ${"shiftNameId" in target ? "st.shift_name_id" : "stp.position_type_id"} = ?
     ORDER BY st.start_time`,
    ["shiftNameId" in target ? target.shiftNameId : target.positionTypeId]
  );

  const people = new Map<number, { email: string; name: string; lines: string[] }>();
  for (const r of rows) {
    const person = people.get(r.shiftboard_id) ?? {
      email: r.email,
      name: r.playa_name,
      lines: [] as string[],
    };
    person.lines.push(`• ${r.shift_name}, ${r.position}, ${r.starts}`);
    people.set(r.shiftboard_id, person);
  }

  for (const [shiftboardId, { email, name, lines }] of people) {
    const [[waiting]] = await pool.query<RowDataPacket[]>(
      `SELECT id, body_text FROM op_email_queue
       WHERE category = ? AND \`to\` = ? AND state = 'queued'
       ORDER BY id DESC LIMIT 1`,
      [CATEGORY, email]
    );
    if (waiting) {
      await pool.query(
        "UPDATE op_email_queue SET body_text = ? WHERE id = ? AND state = 'queued'",
        [withLines(waiting.body_text, lines), waiting.id]
      );
      continue;
    }
    const { bodyText, subject } = await emailText(
      pool,
      "email.description-change",
      {
        link: `${APP_BASE_URL}/volunteers/${shiftboardId}/schedule`,
        name,
        shifts: lines.join("\n"),
      }
    );
    const { id } = await enqueueEmail({
      to: email,
      subject,
      bodyText,
      category: CATEGORY,
      recipientShiftboardId: shiftboardId,
    });
    await pool.query<ResultSetHeader>(
      "UPDATE op_email_queue SET next_attempt_at = NOW() + INTERVAL ? MINUTE WHERE id = ?",
      [HOLD_MINUTES, id]
    );
  }
}
