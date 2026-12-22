import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import {
  IResShiftPositionPrerequisiteItem,
  IResShiftPositionRoleItem,
  IResShiftPositionRowItem,
} from "@/components/types/shifts/positions";
import { PROTECTED_ROLE_IDS } from "@/constants";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

const shiftPositionDefaults = async (
  req: NextApiRequest,
  res: NextApiResponse
) => {
  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get all positions
      const [dbPositionList] = await pool.query<RowDataPacket[]>(
        `SELECT
          position,
          position_type_id
        FROM op_position_type
        ORDER BY position COLLATE utf8mb4_general_ci`
      );
      const resPositionList = dbPositionList.map(
        ({ position, position_type_id }) => {
          const resPositionItem: IResShiftPositionRowItem = {
            id: position_type_id,
            name: position,
          };

          return resPositionItem;
        }
      );
      // get all prerequisites
      const [dbPrerequisiteList] = await pool.query<RowDataPacket[]>(
        `SELECT
          shift_category,
          shift_category_id
        FROM op_shift_category
        WHERE department="Training"
          AND delete_category=false
        ORDER BY shift_category COLLATE utf8mb4_general_ci`
      );
      const resPrerequisiteList = dbPrerequisiteList.map(
        ({ shift_category, shift_category_id }) => {
          const resPrerequisiteItem: IResShiftPositionPrerequisiteItem = {
            id: shift_category_id,
            name: shift_category,
          };

          return resPrerequisiteItem;
        }
      );
      // get all roles
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          role,
          role_id
        FROM op_roles
        WHERE display=true
        AND delete_role=false
        ORDER BY role COLLATE utf8mb4_general_ci`
      );
      const resRoleList = dbRoleList.map(({ role, role_id }) => {
        const resRoleItem: IResShiftPositionRoleItem = {
          id: role_id,
          name: role,
        };

        return resRoleItem;
      });

      // #807: roles a position can give, whatever the pickers above show
      const [dbGrantRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          role,
          role_id
        FROM op_roles
        WHERE delete_role=false
        AND role_id NOT IN (?)
        ORDER BY role COLLATE utf8mb4_general_ci`,
        [PROTECTED_ROLE_IDS]
      );

      // #807: positions another one can sign people into
      const [dbEnrollList] = await pool.query<RowDataPacket[]>(
        `SELECT
          position,
          position_type_id
        FROM op_position_type
        WHERE delete_position=false
        ORDER BY position COLLATE utf8mb4_general_ci`
      );

      return res.status(200).json({
        enrollList: dbEnrollList.map(({ position, position_type_id }) => ({
          id: position_type_id,
          name: position,
        })),
        grantRoleList: dbGrantRoleList.map(({ role, role_id }) => ({
          id: role_id,
          name: role,
        })),
        positionList: resPositionList,
        prerequisiteList: resPrerequisiteList,
        roleList: resRoleList,
      });
    }

    // default
    // ------------------------------------------------------------
    // send error message
    default: {
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default withAuth(shiftPositionDefaults);
