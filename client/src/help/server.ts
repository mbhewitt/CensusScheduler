// Server only: who is asking, and which stored edits apply. Never import this
// or help/topics from a client component (tests/unit/help.test.ts checks).
import type { RowDataPacket } from "mysql2";
import type { NextApiRequest } from "next";

import { ROLE_CENSUS_DRIVER_ID, ROLE_LEAD_INVITE_ID } from "@/constants";
import { hasRole, isAdmin, isContentEditor, isFormEditor } from "@/lib/authz";
import { NOW_PT } from "@/lib/content";
import { isDataEntryDevice, isProvisionedDevice } from "@/lib/device";
import { resultsFormIds } from "@/lib/formResults";
import { isOnPlayaRequest } from "@/lib/onPlaya";
import { can, canEach, roleIdsOf } from "@/lib/permissions";
import { PERMISSIONS, type Permission } from "@/lib/permissions.logic";
import { isReadOnly } from "@/lib/readOnly";
import { readSessionFromRequest } from "@/lib/session";
import { pool } from "lib/database";

// Shift Lead, Census Lab Host, Volunteer Coordinator, Manager
const LEAD_ROLE_IDS = [92220, 25407, 2000052, 2000051];

// tag → the permission behind it on one shift
const SHIFT_TAGS: [string, Permission][] = [
  ["shift:add-others", "shift_volunteers:add"],
  ["shift:check-in", "shift_volunteers:check_in"],
  ["shift:remove-others", "shift_volunteers:remove"],
  ["shift:cancel", "shift:cancel"],
  ["shift:review", "reviews:write"],
];

const signedUpToLead = async (shiftboardId: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT 1
     FROM op_volunteer_shifts AS vs
     JOIN op_shift_time_position AS stp
       ON stp.time_position_id = vs.time_position_id
       AND NOT stp.remove_time_position
     JOIN op_position_type AS pt ON pt.position_type_id = stp.position_type_id
     JOIN op_shift_times AS st
       ON st.shift_times_id = stp.shift_times_id AND NOT st.remove_shift_time
     WHERE vs.shiftboard_id = ? AND NOT vs.remove_shift AND pt.\`lead\`
       AND st.end_time >= DATE_SUB(${NOW_PT}, INTERVAL 1 DAY)
     LIMIT 1`,
    [shiftboardId]
  );
  return rows.length > 0;
};

// who is signed up for a shift: a lead may review only some of them
const onTheShift = async (shiftTimesId: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT DISTINCT vs.shiftboard_id
     FROM op_volunteer_shifts AS vs
     JOIN op_shift_time_position AS stp
       ON stp.time_position_id = vs.time_position_id
       AND NOT stp.remove_time_position
     WHERE stp.shift_times_id = ? AND NOT vs.remove_shift`,
    [shiftTimesId]
  );
  return rows.map((r) => Number(r.shiftboard_id)).filter((id) => id > 0);
};

// future / during / past, on the clock the check-in buttons use
const shiftState = async (shiftTimesId: number) => {
  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT canceled,
       CASE
         WHEN ${NOW_PT} < DATE_SUB(start_time, INTERVAL 1 HOUR) THEN 'future'
         WHEN ${NOW_PT} <= DATE_ADD(end_time, INTERVAL 2 HOUR) THEN 'during'
         ELSE 'past'
       END AS phase
     FROM op_shift_times
     WHERE shift_times_id = ? AND NOT remove_shift_time`,
    [shiftTimesId]
  );
  return row
    ? [`shift:${row.phase}`, ...(row.canceled ? ["shift:canceled"] : [])]
    : [];
};

export const helpViewer = async (
  req: NextApiRequest,
  { narrow, shiftTimesId }: { narrow: boolean; shiftTimesId?: number }
) => {
  const session = await readSessionFromRequest(req);
  const me = session && session.shiftboardId > 0 ? session.shiftboardId : 0;
  const onPlaya = isOnPlayaRequest(req.cookies);
  const facts = new Set<string>();
  const tag = (name: string, on: unknown) => on && facts.add(name);

  tag("signed-in", me);
  tag("on-playa", onPlaya);
  tag(
    "pink-tablet",
    isProvisionedDevice(req.cookies) && !isDataEntryDevice(req.cookies)
  );
  tag("phone", narrow);
  tag("read-only", isReadOnly());
  tag("okta", process.env.NEXT_PUBLIC_OKTA_ENABLED === "true");

  if (me) {
    const [admin, editor, forms, invited, driver, roles, results] =
      await Promise.all([
        isAdmin(me),
        isContentEditor(me),
        isFormEditor(me),
        hasRole(me, ROLE_LEAD_INVITE_ID),
        hasRole(me, ROLE_CENSUS_DRIVER_ID),
        roleIdsOf(me),
        resultsFormIds(me),
      ]);
    tag("admin", admin);
    tag("content-editor", editor);
    tag("form-editor", forms);
    tag("form-results", results === "all" || results.size > 0);
    tag("lead-round", admin || forms || invited || driver);
    tag(
      "lead",
      admin ||
        LEAD_ROLE_IDS.some((id) => roles.has(id)) ||
        (await signedUpToLead(me))
    );
  }

  const all = Object.keys(PERMISSIONS) as Permission[];
  const held = await Promise.all(all.map((p) => can(session, p, { onPlaya })));
  all.forEach((p, i) => tag(`perm:${p}`, held[i]));

  // on a shift's page: what can be done on that shift. Elsewhere: whether the
  // reader could do it on some shift (their own, for a lead).
  // not the reader: what you may do to yourself is not "for others"
  const people = shiftTimesId
    ? (await onTheShift(shiftTimesId)).filter((id) => id !== me)
    : [];
  const onShift = await Promise.all(
    SHIFT_TAGS.map(async ([, p]) =>
      shiftTimesId
        ? // as the roster route asks it: for anyone, or for someone on it
          (
            await canEach(session, p, { onPlaya, shiftTimesId }, [
              undefined,
              ...people,
            ])
          ).some(Boolean)
        : facts.has(`perm:${p}`) || facts.has("lead")
    )
  );
  SHIFT_TAGS.forEach(([name], i) => tag(name, onShift[i]));
  if (shiftTimesId) {
    (await shiftState(shiftTimesId)).forEach((name) => facts.add(name));
  }

  return { facts, me };
};

export const slugOf = (topicId: string, blockId: string) =>
  `help.${topicId}.${blockId}`;

// Published help edits, by slug. They win over the built-in text; a deploy
// never writes here.
export const publishedHelp = async () => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT slug, html FROM op_content
     WHERE valid_to IS NULL AND NOT is_draft AND slug LIKE 'help.%'`
  );
  return new Map<string, string>(rows.map((r) => [r.slug, r.html]));
};
