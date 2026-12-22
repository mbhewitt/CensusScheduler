import type { RowDataPacket } from "mysql2";

import { isFormEditor } from "@/lib/authz";
import { parseJson } from "@/lib/formsDb";
import { roleIdsOf } from "@/lib/permissions";
import { pool } from "lib/database";

// #940 R1: the form ids whose results this person may see — every form for a
// FormEditor, else the forms listing any role they hold (cascading roles count)
export const resultsFormIds = async (
  shiftboardId: number
): Promise<"all" | Set<number>> => {
  if (await isFormEditor(shiftboardId)) return "all";
  const [roleIds, [rows]] = await Promise.all([
    roleIdsOf(shiftboardId),
    pool.query<RowDataPacket[]>(
      "SELECT form_id, results_role_ids FROM op_forms WHERE results_role_ids IS NOT NULL"
    ),
  ]);
  return new Set(
    rows
      .filter((r) =>
        parseJson<number[]>(r.results_role_ids, []).some((id) =>
          roleIds.has(id)
        )
      )
      .map((r) => Number(r.form_id))
  );
};

export const seesResults = async (shiftboardId: number, formId: number) => {
  const ids = await resultsFormIds(shiftboardId);
  return ids === "all" || ids.has(formId);
};
