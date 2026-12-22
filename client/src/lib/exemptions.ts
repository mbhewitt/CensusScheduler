import type { RowDataPacket } from "mysql2";
import type { Pool, PoolConnection } from "mysql2/promise";

import { ROLE_EXEMPT_ID } from "@/constants";
import { pool } from "lib/database";

// #613: the one Exempt role plus op_exemptions saying which requirements it
// waives. A row only counts while its person holds the role, so removing the
// role switches all of someone's exemptions off.
const holdsExemptRole = (who: string) =>
  `EXISTS (SELECT 1 FROM op_volunteer_roles AS xr
     WHERE xr.shiftboard_id = ${who} AND xr.role_id = ${ROLE_EXEMPT_ID}
       AND NOT xr.remove_role)`;

// SQL: true when volunteer `who` is exempt from the requirement `key`
// (both SQL expressions).
export const exemptSql = (who: string, key: string) =>
  `EXISTS (SELECT 1 FROM op_exemptions AS x
     WHERE x.shiftboard_id = ${who} AND x.requirement = ${key}
       AND ${holdsExemptRole("x.shiftboard_id")})`;

export const exemptionsOf = async (
  shiftboardId: number,
  db: Pool | PoolConnection = pool
) => {
  const [rows] = await db.query<RowDataPacket[]>(
    `SELECT e.requirement FROM op_exemptions AS e
     WHERE e.shiftboard_id = ? AND ${holdsExemptRole("e.shiftboard_id")}`,
    [shiftboardId]
  );
  return new Set(rows.map((r) => String(r.requirement)));
};

// everything someone can be exempted from, labelled for the admin picker
export const requirementList = async () => {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT CONCAT('course:', training_id) AS k,
       CONCAT('Training course: ', training_name) AS label
     FROM op_trainings WHERE NOT delete_training
     UNION ALL
     SELECT CONCAT('prereq:', sc.shift_category_id),
       CONCAT('Training shift before: ', sc.shift_category, ' positions')
     FROM op_shift_category AS sc
     WHERE NOT sc.delete_category AND EXISTS (
       SELECT 1 FROM op_position_type AS pt
       WHERE pt.prerequisite_id = sc.shift_category_id AND NOT pt.delete_position)
     UNION ALL
     SELECT CONCAT('points:', role_id), CONCAT('Shift points: ', role)
     FROM op_roles
     WHERE census_shift_points IS NOT NULL AND NOT delete_role`
  );
  return [
    ...rows.map((r) => ({ key: String(r.k), label: String(r.label) })),
    { key: "lab-steward", label: "Census Lab Steward shift (lab campers)" },
    // #580: unlike the Staff credential, a SAP still has to be issued
    {
      key: "sap-shifts",
      label: "SAP shift requirements (still needs a SAP)",
    },
  ];
};
