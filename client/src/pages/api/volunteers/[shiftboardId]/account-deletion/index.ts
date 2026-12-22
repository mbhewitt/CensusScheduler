import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { extractActingAsToken } from "@/lib/actingAs";
import { actor } from "@/lib/actor";
import { isAdmin } from "@/lib/authz";
import { EraseRefused, eraseVolunteer } from "@/lib/eraseVolunteer";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// #209: a volunteer asks for their account to be deleted; an Admin carries it
// out. GET and DELETE (withdraw or dismiss) are for the volunteer and Admins,
// POST (ask) for the volunteer alone, and PATCH (erase, no undo) for an Admin,
// only when it was asked for.
const accountDeletion = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const id = Number(req.query.shiftboardId);
  const refuse = (statusCode: number, message: string) =>
    res.status(statusCode).json({ statusCode, message });
  const isSelf = session.shiftboardId === id;
  const admin = await isAdmin(session.shiftboardId);
  if (!isSelf && !admin) return refuse(403, "Forbidden");

  const [[row]] = await pool.query<RowDataPacket[]>(
    `SELECT DATE_FORMAT(
       CONVERT_TZ(deletion_requested_at, @@session.time_zone, 'America/Los_Angeles'),
       '%M %e, %Y') AS requestedAt
     FROM op_volunteers WHERE shiftboard_id = ? AND delete_volunteer = false`,
    [id]
  );
  if (!row) return refuse(404, "Volunteer not found");

  const setRequested = async (value: string) => {
    await pool.query(
      `UPDATE op_volunteers
       SET changed_by = ${actor()}, deletion_requested_at = ${value}
       WHERE shiftboard_id = ?`,
      [id]
    );
    return res.status(200).json({ statusCode: 200, message: "OK" });
  };

  switch (req.method) {
    case "GET":
      return res.status(200).json({ requestedAt: row.requestedAt });
    case "POST":
      if (!isSelf)
        return refuse(403, "Only you can ask for your account to be deleted.");
      return setRequested("COALESCE(deletion_requested_at, NOW())");
    case "DELETE":
      return setRequested("NULL");
    case "PATCH": {
      // signed in as yourself: no bot acting for an Admin
      if (!admin || extractActingAsToken(req.headers.authorization))
        return refuse(403, "Only an Admin can delete an account.");
      if (JSON.parse(req.body || "{}").confirm !== "DELETE")
        return refuse(400, "Type DELETE to confirm.");
      if (!row.requestedAt)
        return refuse(409, "This volunteer has not asked for that.");
      try {
        return res.status(200).json(await eraseVolunteer(id));
      } catch (error) {
        if (error instanceof EraseRefused) return refuse(409, error.message);
        throw error;
      }
    }
    default:
      return refuse(405, "Method not allowed");
  }
};

export default withAuth(accountDeletion);
