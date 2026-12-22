import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor } from "@/lib/actor";
import { isOwnerOrAdmin } from "@/lib/authz";
import { censusStat } from "@/lib/censusStats";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #968: the Census stat on a volunteer's badge.
// GET (owner or Admin) → { statId }. PUT (owner) { statId | null }: an id from
// lib/censusStats.ts, never free text, so a badge only shows published figures.
const favoriteStat = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const id = Number(req.query.shiftboardId);
  const deny = () =>
    res.status(403).json({ statusCode: 403, message: "Forbidden" });

  if (req.method === "GET") {
    if (!(await isOwnerOrAdmin(session, id))) return deny();
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT favorite_stat FROM op_volunteers WHERE shiftboard_id = ?",
      [id]
    );
    return res.status(200).json({ statId: rows[0]?.favorite_stat ?? null });
  }

  if (req.method !== "PUT")
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  // your favorite is yours to pick
  if (session.shiftboardId !== id) return deny();
  const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
  const statId = body?.statId ?? null;
  if (statId !== null && !censusStat(statId))
    return res.status(400).json({ statusCode: 400, message: "Unknown stat" });
  await pool.query(
    `UPDATE op_volunteers SET favorite_stat = ?, changed_by = ${actor()} WHERE shiftboard_id = ?`,
    [statId, id]
  );
  return res.status(200).json({ statId });
};

export default withAuth(favoriteStat);
