import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actorLabel } from "@/lib/actor";
import { describeAccount, mergeAccounts } from "@/lib/mergeAccounts";
import { withSuperAdmin } from "@/lib/withSuperAdmin";
import type { IResMergeLists } from "@/components/types/mergeAccounts";
import { pool } from "lib/database";

const lists = async (): Promise<IResMergeLists> => {
  const [merges] = await pool.query<RowDataPacket[]>(
    `SELECT a.secondary_shiftboard_id, a.primary_shiftboard_id,
       CONVERT_TZ(a.created_at, 'UTC', 'America/Los_Angeles') AS created_at,
       a.changed_by, p.playa_name AS primary_name, m.playa_name AS merged_by
     FROM op_volunteer_aliases AS a
     LEFT JOIN op_volunteers AS p ON p.shiftboard_id = a.primary_shiftboard_id
     LEFT JOIN op_volunteers AS m ON m.shiftboard_id = a.changed_by
     ORDER BY a.created_at DESC`
  );
  // ponytail: exact matches only (case and outer spaces aside). A typo in an
  // email is caught by the name; fuzzy matching if that proves too little.
  const [accounts] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id, playa_name, world_name, email
     FROM op_volunteers WHERE delete_volunteer = false ORDER BY shiftboard_id`
  );
  const suspects: IResMergeLists["suspects"] = [];
  const seen = new Set<string>();
  for (const [column, reason] of [
    ["email", "same email"],
    ["world_name", "same world name"],
  ] as const) {
    const groups = new Map<string, RowDataPacket[]>();
    for (const account of accounts) {
      const value = String(account[column] ?? "")
        .trim()
        .toLowerCase();
      if (!value) continue;
      groups.set(value, [...(groups.get(value) ?? []), account]);
    }
    for (const group of groups.values()) {
      const ids = group.map((a) => a.shiftboard_id).join();
      if (group.length < 2 || seen.has(ids)) continue;
      seen.add(ids);
      suspects.push({
        accounts: group.map((a) => ({
          playaName: a.playa_name ?? "",
          shiftboardId: Number(a.shiftboard_id),
          worldName: a.world_name ?? "",
        })),
        reason,
      });
    }
  }
  return {
    merges: merges.map((m) => ({
      createdAt: m.created_at,
      mergedBy: actorLabel(m.changed_by, m.merged_by),
      primaryId: Number(m.primary_shiftboard_id),
      primaryName: m.primary_name ?? "",
      secondaryId: Number(m.secondary_shiftboard_id),
    })),
    suspects,
  };
};

const isAliased = async (id: number) => {
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT 1 FROM op_volunteer_aliases WHERE secondary_shiftboard_id = ?",
    [id]
  );
  return rows.length > 0;
};

// #435. GET: the merges made and likely duplicates; with primaryId and
// secondaryId, what each holds. POST {primaryId, secondaryId}: link them.
export default withSuperAdmin(
  async (req: NextApiRequest, res: NextApiResponse, session) => {
    if (req.method !== "GET" && req.method !== "POST") {
      return res
        .status(405)
        .json({ statusCode: 405, message: "Method not allowed" });
    }
    const source =
      req.method === "GET" ? req.query : JSON.parse(req.body || "{}");
    if (req.method === "GET" && source.primaryId === undefined) {
      return res.status(200).json(await lists());
    }
    const primary = Number(source.primaryId);
    const secondary = Number(source.secondaryId);
    const fail = (message: string) =>
      res.status(400).json({ statusCode: 400, message });

    if (![primary, secondary].every((id) => Number.isSafeInteger(id) && id > 0))
      return fail("Choose both accounts.");
    if (primary === secondary) return fail("Those are the same account.");
    if (secondary === session.shiftboardId)
      return fail("You can't merge away the account you are signed in with.");
    if (await isAliased(primary))
      return fail("The account to keep has itself been merged into another.");
    if (await isAliased(secondary))
      return fail("That id has already been merged.");

    const [keep, other] = await Promise.all([
      describeAccount(primary),
      describeAccount(secondary),
    ]);
    if (!keep?.hasAccount) return fail("The account to keep was not found.");
    if (!other) return fail("Nothing is recorded under the other id.");
    if (req.method === "GET") {
      return res.status(200).json({ primary: keep, secondary: other });
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await mergeAccounts(conn, primary, secondary);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    return res.status(200).json({ statusCode: 200, message: "OK" });
  }
);
