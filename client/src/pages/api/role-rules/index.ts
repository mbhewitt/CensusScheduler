import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResRoleRules } from "@/components/types/roleRules";
import { actor } from "@/lib/actor";
import { joinRuleMatches, NEVER_BY_RULE } from "@/lib/roleJoinRules";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import { pool } from "lib/database";

// #426: the roles-on-join rules and a dry run of who they match. A rule hands
// out a role (and whatever it grants), so super admin only.
const whole = (v: unknown, max: number) =>
  Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max;
const bad = (res: NextApiResponse, message: string) =>
  res.status(400).json({ statusCode: 400, message });

const roleRules = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    case "GET": {
      const [rules] = await pool.query<RowDataPacket[]>(
        `SELECT jr.rule_id, jr.role_id, jr.shift_category, jr.min_count,
          jr.years, r.role
        FROM op_role_join_rule AS jr
        JOIN op_roles AS r ON r.role_id=jr.role_id AND r.delete_role=false
        ORDER BY r.role, jr.rule_id`
      );
      const [categories] = await pool.query<RowDataPacket[]>(
        `SELECT DISTINCT shift_category FROM op_shift_history
        WHERE shift_category IS NOT NULL ORDER BY shift_category`
      );
      const result: IResRoleRules = {
        categories: categories.map((c) => String(c.shift_category)),
        rules: await Promise.all(
          rules.map(async (r) => {
            const rule = {
              minCount: Number(r.min_count),
              roleId: Number(r.role_id),
              shiftCategory: String(r.shift_category),
              years: Number(r.years),
            };
            return {
              ...rule,
              id: Number(r.rule_id),
              people: await joinRuleMatches(rule),
              roleName: String(r.role),
            };
          })
        ),
      };
      return res.status(200).json(result);
    }

    case "POST": {
      const { minCount, roleId, shiftCategory, years } =
        JSON.parse(req.body) ?? {};
      const category =
        typeof shiftCategory === "string" ? shiftCategory.trim() : "";
      if (!category || category.length > 128) {
        return bad(res, "Choose a shift category.");
      }
      if (!whole(minCount, 1000) || !whole(years, 50)) {
        return bad(res, "Shifts and years must be whole numbers above zero.");
      }
      if (NEVER_BY_RULE.includes(Number(roleId))) {
        return bad(res, "Admin can't be granted by a rule.");
      }
      const [role] = await pool.query<RowDataPacket[]>(
        "SELECT 1 FROM op_roles WHERE role_id=? AND delete_role=false",
        [Number(roleId) || 0]
      );
      if (!role.length) return bad(res, "Unknown role.");
      await pool.query(
        `INSERT INTO op_role_join_rule
          (changed_by, role_id, shift_category, min_count, years)
        VALUES (${actor()}, ?, ?, ?, ?)`,
        [Number(roleId), category, minCount, years]
      );
      return res.status(201).json({ statusCode: 201, message: "Created" });
    }

    case "DELETE": {
      const ruleId = Number(req.query.ruleId);
      if (!ruleId) return bad(res, "Unknown rule.");
      // the history row records who removed it
      await pool.query(
        `UPDATE op_role_join_rule SET changed_by=${actor()} WHERE rule_id=?`,
        [ruleId]
      );
      await pool.query("DELETE FROM op_role_join_rule WHERE rule_id=?", [
        ruleId,
      ]);
      return res.status(200).json({ statusCode: 200, message: "OK" });
    }

    default: {
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    }
  }
};

export default withSuperAdmin(roleRules);
