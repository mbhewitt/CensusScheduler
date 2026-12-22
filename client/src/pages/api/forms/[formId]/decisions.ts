import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { isFormEditor } from "@/lib/authz";
import { emailText } from "@/lib/emailTemplates";
import { sendFormInvites } from "@/lib/formInvites";
import { FORM_COLS, parseBody, toForm } from "@/lib/formsDb";
import { withAuth } from "@/lib/withAuth";
import { cspShortWarning } from "lib/cspDb";
import { pool } from "lib/database";
import { enqueueEmail } from "lib/mail";

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? "https://volunteers.census.burningman.org";

// PUT /api/forms/[formId]/decisions (#845 / #846), FormEditor only:
// { shiftboardId, key, value } — value = one of the decision's options, or
// null to clear. Only for people who answered the form.
// - the chosen option's role is granted; the decision's other options' roles
//   are removed (so changing Census Lab → Counter Culture swaps the role)
// - an option marked email sends email.form-decision, once per person per
//   choice (Mew: positive decisions only, so only those options are marked)
// ponytail: removing the other options' roles also removes one granted by
// hand elsewhere; decision roles are meant to be owned by the decision.
const decisions = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  if (req.method !== "PUT")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  if (!(await isFormEditor(session.shiftboardId)))
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  const formId = Number(req.query.formId);
  const { key, shiftboardId, value } = parseBody(req.body);
  const bad = (message: string) =>
    res.status(400).json({ statusCode: 400, message });

  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT ${FORM_COLS} FROM op_forms f WHERE f.form_id = ?`,
    [formId]
  );
  const form = rows[0] && toForm(rows[0]);
  const decision = form?.decisions.find((d) => d.key === key);
  if (!decision) return bad("Unknown decision.");
  const option =
    value === null ? null : decision.options.find((o) => o.value === value);
  if (option === undefined) return bad("Unknown choice.");
  const [person] = await pool.query<RowDataPacket[]>(
    `SELECT v.shiftboard_id, v.email, v.playa_name, v.world_name
    FROM op_form_responses r
    JOIN op_volunteers v ON v.shiftboard_id = r.shiftboard_id
    WHERE r.form_id = ? AND r.shiftboard_id = ?`,
    [formId, Number(shiftboardId)]
  );
  if (!person[0])
    return res
      .status(404)
      .json({ statusCode: 404, message: "They haven't answered this form." });
  const who = person[0].shiftboard_id as number;
  const by = session.shiftboardId;

  await pool.query(
    `INSERT INTO op_form_decisions
      (form_id, shiftboard_id, decision_key, value, changed_by)
    VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE value = VALUES(value), changed_by = VALUES(changed_by)`,
    [formId, who, decision.key, option?.value ?? null, by]
  );

  const others = decision.options
    .map((o) => o.roleId)
    .filter((r): r is number => !!r && r !== option?.roleId);
  if (others.length)
    await pool.query(
      `UPDATE op_volunteer_roles
      SET changed_by = ?, add_role = false, remove_role = true
      WHERE shiftboard_id = ? AND role_id IN (?) AND remove_role = false`,
      [by, who, others]
    );
  if (option?.roleId) {
    const [upd] = await pool.query(
      `UPDATE op_volunteer_roles
      SET changed_by = ?, add_role = true, remove_role = false
      WHERE shiftboard_id = ? AND role_id = ?`,
      [by, who, option.roleId]
    );
    if (!(upd as { affectedRows: number }).affectedRows)
      await pool.query(
        `INSERT INTO op_volunteer_roles
          (changed_by, add_role, remove_role, role_id, shiftboard_id)
        VALUES (?, true, false, ?, ?)`,
        [by, option.roleId, who]
      );
    await sendFormInvites({ roleId: option.roleId, shiftboardId: who });
  }

  if (option?.email && person[0].email) {
    const category = `form-decision:${formId}:${decision.key}:${option.value}`;
    const [sent] = await pool.query<RowDataPacket[]>(
      "SELECT 1 FROM op_email_queue WHERE category = ? AND `to` = ? LIMIT 1",
      [category, person[0].email]
    );
    if (!sent.length) {
      const { bodyText, subject } = await emailText(
        pool,
        "email.form-decision",
        {
          decision: option.label,
          form: form!.title,
          link: APP_BASE_URL,
          name: person[0].playa_name || person[0].world_name || "",
        }
      );
      await enqueueEmail({
        bodyText,
        category,
        recipientShiftboardId: who,
        subject,
        to: person[0].email,
      });
    }
  }
  return res.status(200).json({
    ok: true,
    // #774: a camp or ticket role asks for CSP; say so, never block
    warning: option?.roleId ? await cspShortWarning(pool, who) : null,
  });
};

export default withAuth(decisions);
