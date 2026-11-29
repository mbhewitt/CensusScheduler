import { RowDataPacket } from "mysql2";
import { NextApiRequest, NextApiResponse } from "next";

import type { IReqShiftCategoryItem } from "@/components/types/shifts/categories";
import { actor } from "@/lib/actor";
import { toDescriptionHtml } from "@/lib/content";
import { withWriteGuard } from "@/lib/withWriteGuard";
import { pool } from "lib/database";

const shiftCategories = async (req: NextApiRequest, res: NextApiResponse) => {
  const { categoryId } = req.query;

  switch (req.method) {
    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update shift category
      const {
        department: { name: departmentName },
        description,
        name: categoryName,
      }: IReqShiftCategoryItem = JSON.parse(req.body);

      await pool.query<RowDataPacket[]>(
        `UPDATE op_shift_category
        SET
          changed_by = ${actor()}, department=?,
          description=?,
          shift_category=?,
          update_category=true
        WHERE shift_category_id=?`,
        [
          departmentName,
          toDescriptionHtml(description),
          categoryName,
          categoryId,
        ]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // delete
    // ------------------------------------------------------------
    case "DELETE": {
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
export default withWriteGuard(shiftCategories, "superadmin");
