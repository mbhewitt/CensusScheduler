import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type {
  IReqToggleEmailUnsubscribed,
  IReqToggleMailingList,
} from "@/components/types/volunteer-info";
import { ROLE_DO_NOT_CONTACT_ID } from "@/constants";
import { pool } from "lib/database";
import { withAuth } from "@/lib/withAuth";
import { actor } from "@/lib/actor";
import { isMailingList } from "@/lib/mailingLists";
import { roleIdsOf } from "@/lib/permissions";

// Toggles the EmailUnsubscribed role on op_volunteer_roles. Mirrors the
// other-sap endpoint pattern: SELECT-then-branch into UPDATE or INSERT.
// The mail layer (client/lib/mail/queue.ts) checks this role at enqueue
// time and skips the send. With { list, wants } it ticks or unticks one of the
// mailing lists instead (op_mailing_list, applied by etl/list_optins.py).
const ROLE_EMAIL_UNSUBSCRIBED_ID = 2000020;

const emailPreference = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { shiftboardId } = req.query;

  // Self-only: prevents an admin or anyone else from flipping this for
  // another volunteer. Admins can already manage roles directly on the
  // Roles page if they need to unsubscribe someone on their behalf.
  if (Number(shiftboardId) !== session.shiftboardId) {
    return res.status(403).json({
      statusCode: 403,
      message: "Forbidden",
    });
  }

  switch (req.method) {
    case "POST": {
      const {
        list,
        unsubscribed,
        wants,
      }: Partial<IReqToggleEmailUnsubscribed & IReqToggleMailingList> =
        JSON.parse(req.body);

      if (list !== undefined) {
        if (!isMailingList(list) || typeof wants !== "boolean") {
          return res
            .status(400)
            .json({ statusCode: 400, message: "Need a list and wants" });
        }
        if (
          wants &&
          (await roleIdsOf(session.shiftboardId)).has(ROLE_DO_NOT_CONTACT_ID)
        ) {
          return res.status(403).json({
            statusCode: 403,
            message: "Please email census@burningman.org to join this list",
          });
        }
        await pool.query(
          `INSERT INTO op_mailing_list (shiftboard_id, list, wants, changed_by)
           VALUES (?, ?, ?, ${actor()})
           ON DUPLICATE KEY UPDATE
             wants = VALUES(wants), changed_by = VALUES(changed_by)`,
          [session.shiftboardId, list, wants]
        );
        return res.status(201).json({ statusCode: 201, message: "Created" });
      }

      const [addRole, removeRole] = [unsubscribed === true, unsubscribed === false];

      const [dbVolunteerRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT shiftboard_id
        FROM op_volunteer_roles
        WHERE role_id=?
        AND shiftboard_id=?`,
        [ROLE_EMAIL_UNSUBSCRIBED_ID, shiftboardId]
      );
      const [dbVolunteerRoleFirst] = dbVolunteerRoleList;

      if (dbVolunteerRoleFirst) {
        await pool.query(
          `UPDATE op_volunteer_roles
          SET changed_by = ${actor()}, add_role=?, remove_role=?
          WHERE role_id=?
          AND shiftboard_id=?`,
          [addRole, removeRole, ROLE_EMAIL_UNSUBSCRIBED_ID, shiftboardId]
        );
      } else {
        await pool.query(
          `INSERT INTO op_volunteer_roles (
            changed_by, add_role,
            remove_role,
            role_id,
            shiftboard_id
          )
          VALUES (${actor()}, ?, ?, ?, ?)`,
          [addRole, removeRole, ROLE_EMAIL_UNSUBSCRIBED_ID, shiftboardId]
        );
      }

      return res.status(201).json({
        statusCode: 201,
        message: "Created",
      });
    }

    default: {
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default withAuth(emailPreference);
