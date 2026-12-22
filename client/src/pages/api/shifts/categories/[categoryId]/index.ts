import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqShiftCategoryItem } from "@/components/types/shifts/categories";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { isName } from "@/lib/setupRules";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const shiftCategories = async (req: NextApiRequest, res: NextApiResponse) => {
  const { categoryId } = req.query;

  switch (req.method) {
    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update shift category
      const {
        department: { name: departmentName },
        name: categoryName,
      }: IReqShiftCategoryItem = JSON.parse(req.body);
      // #852: the form's required fields
      if (!isName(categoryName) || !isName(departmentName)) {
        return res
          .status(400)
          .json({
            statusCode: 400,
            message: "A name and department are required.",
          });
      }

      await pool.query<RowDataPacket[]>(
        `UPDATE op_shift_category
        SET
          changed_by = ${actor()}, department=?,
          shift_category=?,
          update_category=true
        WHERE shift_category_id=?`,
        [departmentName, categoryName, categoryId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // delete
    // ------------------------------------------------------------
    case "DELETE": {
      // the dialog blocks this; same check server-side so a direct call
      // can't orphan live rows under a deleted parent (#876)
      const [dbInUse] = await pool.query<RowDataPacket[]>(
        `SELECT 1 FROM op_shift_name WHERE shift_category_id=? AND delete_shift=false LIMIT 1`,
        [categoryId]
      );
      if (dbInUse.length > 0) {
        return res.status(409).json({
          statusCode: 409,
          message:
            "This category still has shift types. Move or delete them first.",
        });
      }
      // delete shift category
      await pool.query<RowDataPacket[]>(
        `UPDATE op_shift_category
        SET changed_by = ${actor()}, delete_category=true
        WHERE shift_category_id=?`,
        [categoryId]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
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

// Super admin only, like the setup pages' AuthGate (#535, #687).
export default withWriteGuard(shiftCategories, "superadmin", {
  draft: true,
  permission: "shift_setup:update",
});
