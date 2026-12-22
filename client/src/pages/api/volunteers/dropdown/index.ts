import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type {
  IResVolunteerDefaultItem,
  IResVolunteerRoleItem,
} from "@/components/types/volunteers";
import { ROLE_CORE_CREW_ID } from "@/constants";
import { isAdmin } from "@/lib/authz";
import { isProvisionedDevice } from "@/lib/device";
import { readSessionFromRequest } from "@/lib/session";
import { pool } from "lib/database";

const volunteers = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // Signed out, only a provisioned device (the passcode sign-in
      // autocomplete) gets the list; the same check /api/sign-in makes.
      const session = await readSessionFromRequest(req);
      if (!session && !isProvisionedDevice(req.cookies)) {
        return res
          .status(401)
          .json({ statusCode: 401, message: "Authentication required" });
      }

      const { filter } = req.query;
      let dbVolunteerList: RowDataPacket[] = [];

      switch (filter) {
        // get core volunteers
        case "core": {
          [dbVolunteerList] = await pool.query<RowDataPacket[]>(
            `SELECT
              r.role_id,
              r.role,
              v.playa_name,
              v.shiftboard_id,
              v.world_name
            FROM op_volunteers AS v
            JOIN op_volunteer_roles AS vr
            ON vr.shiftboard_id=v.shiftboard_id
            AND vr.remove_role=false
            JOIN op_roles AS r
            ON r.role_id=vr.role_id
            AND r.role_id=?
            WHERE v.delete_volunteer=false
            ORDER BY playa_name COLLATE utf8mb4_general_ci`,
            [ROLE_CORE_CREW_ID]
          );
          break;
        }
        // get all volunteers
        default: {
          [dbVolunteerList] = await pool.query<RowDataPacket[]>(
            `SELECT
              r.role_id,
              r.role,
              v.playa_name,
              v.shiftboard_id,
              v.world_name
            FROM op_volunteers AS v
            LEFT JOIN (op_volunteer_roles AS vr
              JOIN op_roles AS r
              ON r.role_id=vr.role_id
              AND r.delete_role=false)
            ON vr.shiftboard_id=v.shiftboard_id
            AND vr.remove_role=false
            WHERE v.delete_volunteer=false
            ORDER BY playa_name COLLATE utf8mb4_general_ci`
          );
          break;
        }
      }

      const resVolunteerList: IResVolunteerDefaultItem[] = [];

      dbVolunteerList.forEach(
        ({
          playa_name,
          role,
          role_id,
          shiftboard_id,
          world_name,
        }: RowDataPacket) => {
          const resVolunteerLast: IResVolunteerDefaultItem | undefined =
            resVolunteerList.at(-1);

          // if volunteer in last row is same as this row
          // then add role
          if (
            resVolunteerLast &&
            resVolunteerLast.shiftboardId === shiftboard_id
          ) {
            resVolunteerLast.roleList.push({
              id: role_id,
              name: role,
            });
            // else add new volunteer
          } else {
            const resVolunteerNew: IResVolunteerDefaultItem = {
              playaName: playa_name,
              roleList: [] as IResVolunteerRoleItem[],
              shiftboardId: shiftboard_id,
              worldName: world_name ?? "",
            };

            if (role_id) {
              resVolunteerNew.roleList.push({
                id: role_id,
                name: role,
              });
            }

            resVolunteerList.push(resVolunteerNew);
          }
        }
      );

      // #852: signed out (the sign-in page, on-playa walk-ups) gets names
      // only; roles are for signed-in screens
      if (!session) {
        return res
          .status(200)
          .json(resVolunteerList.map((v) => ({ ...v, roleList: [] })));
      }
      if (await isAdmin(session.shiftboardId)) {
        return res.status(200).json(resVolunteerList);
      }
      // everyone else gets only the roles some position asks for (the add
      // dialog greys those out); who is excluded or do-not-contact isn't theirs
      const [asked] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT role_id
        FROM op_position_type
        WHERE role_id IS NOT NULL
        AND delete_position=false`
      );
      const askedIds = new Set(asked.map(({ role_id }) => role_id));
      return res.status(200).json(
        resVolunteerList.map((v) => ({
          ...v,
          roleList: v.roleList.filter(({ id }) => askedIds.has(id)),
        }))
      );
    }

    // default
    // ------------------------------------------------------------
    default: {
      // send error message
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default volunteers;
