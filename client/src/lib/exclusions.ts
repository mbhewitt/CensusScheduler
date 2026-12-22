import {
  ROLE_DO_NOT_CONTACT_ID,
  ROLE_EMAIL_UNSUBSCRIBED_ID,
} from "@/constants";

// #848: shift types and positions can be hidden from a role
// (op_shift_name.hidden_role_id / op_position_type.hidden_role_id). Whoever
// holds that role doesn't see them and can't sign up.

// SQL: true when volunteer `who` (a column or an integer) holds `roleCol`.
export const holds = (roleCol: string, who: string) =>
  `EXISTS (SELECT 1 FROM op_volunteer_roles hvr
     WHERE hvr.role_id = ${roleCol} AND hvr.shiftboard_id = ${who}
       AND hvr.remove_role = false)`;

// SQL: true when `who` may be emailed: not unsubscribed, not Do Not Contact.
// The queue drops them too; an audience uses this so its count is honest.
export const canEmailSql = (who: string) =>
  `NOT (${holds(String(ROLE_EMAIL_UNSUBSCRIBED_ID), who)}
    OR ${holds(String(ROLE_DO_NOT_CONTACT_ID), who)})`;

// SQL: true when the shift type (alias `sn`) or the position of `stp` is
// hidden from `who`.
export const hiddenFromSql = (who: string) =>
  `(${holds("sn.hidden_role_id", who)}
    OR EXISTS (SELECT 1 FROM op_position_type hpt
      WHERE hpt.position_type_id = stp.position_type_id
        AND ${holds("hpt.hidden_role_id", who)}))`;

// AND-clause hiding excluded rows from the signed-in viewer; "" when nobody
// is signed in (tablet guest / anonymous have no roles).
export const hiddenFilterSql = (viewerId: number | undefined) =>
  viewerId && viewerId > 0
    ? `AND NOT ${hiddenFromSql(String(Math.trunc(viewerId)))}`
    : "";
