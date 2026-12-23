import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type {
  IReqVolunteerAccount,
  IResVolunteerAccount,
} from "@/components/types/volunteers";
import { pool } from "lib/database";
import { withAuth } from "@/lib/withAuth";
import { isAdmin, isOwnerOrAdmin } from "@/lib/authz";
import { actor } from "@/lib/actor";
import { extractActingAsToken } from "@/lib/actingAs";
import { EraseRefused, eraseVolunteer } from "@/lib/eraseVolunteer";
import { isOnPlayaRequest } from "@/lib/onPlaya";

const volunteers = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { shiftboardId } = req.query;

  if (!(await isOwnerOrAdmin(session, Number(shiftboardId)))) {
    return res.status(403).json({ statusCode: 403, message: "Forbidden" });
  }

  switch (req.method) {
    // get
    // ------------------------------------------------------------
    case "GET": {
      // get volunteer account
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          r.role,
          r.role_id
        FROM op_roles as r
        JOIN op_volunteer_roles AS vr
        ON r.role_id=vr.role_id
        AND vr.remove_role=false
        AND vr.shiftboard_id=?
        WHERE r.display=true
        AND r.delete_role=false
        ORDER BY r.role COLLATE utf8mb4_general_ci`,
        [shiftboardId]
      );
      const [dbVolunteerList] = await pool.query<RowDataPacket[]>(
        `SELECT
          create_volunteer,
          discord_user_id,
          email,
          email_bounced_at,
          location,
          notes,
          playa_name,
          shiftboard_id,
          world_name
        FROM op_volunteers
        WHERE delete_volunteer=false
        AND shiftboard_id=?
        ORDER BY playa_name COLLATE utf8mb4_general_ci`,
        [shiftboardId]
      );
      const resRoleList = dbRoleList.map(({ role, role_id }) => ({
        id: role_id,
        name: role,
      }));
      const [dbVolunteerFirst] = dbVolunteerList;
      if (!dbVolunteerFirst) {
        return res.status(404).json({
          statusCode: 404,
          message: "Volunteer not found",
        });
      }
      const resVolunteerItem: IResVolunteerAccount = {
        email: dbVolunteerFirst.email ?? "",
        isDiscordLinked: Boolean(dbVolunteerFirst.discord_user_id),
        emailBouncedAt: dbVolunteerFirst.email_bounced_at ?? null,
        isCreated: Boolean(dbVolunteerFirst.create_volunteer),
        location: dbVolunteerFirst.location ?? "",
        // #852: admin notes stay with admins
        notes: (await isAdmin(session.shiftboardId))
          ? (dbVolunteerFirst.notes ?? "")
          : "",
        playaName: dbVolunteerFirst.playa_name ?? "",
        shiftboardId: dbVolunteerFirst.shiftboard_id ?? 0,
        roleList: resRoleList,
        worldName: dbVolunteerFirst.world_name ?? "",
      };

      return res.status(200).json(resVolunteerItem);
    }

    // patch
    // ------------------------------------------------------------
    case "PATCH": {
      // update volunteer account
      const {
        email,
        emailBounced,
        location,
        notes,
        playaName,
        worldName,
      }: IReqVolunteerAccount = JSON.parse(req.body);
      const admin = await isAdmin(session.shiftboardId);
      // #785: only an admin may set/clear the bounced flag; null = leave as is.
      const bounced =
        typeof emailBounced === "boolean" && admin ? emailBounced : null;
      // #852, the account form's rules: notes are admin-only; world name and
      // email are locked on imported (Shiftboard/Okta) records; names and
      // email are required
      const [[current]] = await pool.query<RowDataPacket[]>(
        `SELECT create_volunteer, email, notes, world_name FROM op_volunteers
        WHERE shiftboard_id = ?`,
        [shiftboardId]
      );
      if (!current) {
        return res.status(404).json({ statusCode: 404, message: "Not found" });
      }
      const editsIdentity = admin || Boolean(current.create_volunteer);
      const text = (v: unknown, max = 255) =>
        typeof v === "string" && v.trim() !== "" && v.length <= max;
      if (
        !text(playaName) ||
        (location != null &&
          (typeof location !== "string" || location.length > 255)) ||
        (editsIdentity &&
          (!text(worldName) ||
            !text(email) ||
            !/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(email))) ||
        (admin &&
          notes != null &&
          (typeof notes !== "string" || notes.length > 10000))
      ) {
        return res.status(400).json({ statusCode: 400, message: "Bad fields" });
      }
      const newEmail = editsIdentity ? email : current.email;
      const newWorldName = editsIdentity ? worldName : current.world_name;
      const newNotes = admin ? notes : current.notes;

      await pool.query<RowDataPacket[]>(
        `UPDATE op_volunteers
        SET
          changed_by = ${actor()}, -- the flag must be set before email (MySQL assigns left to right):
          -- a changed email always clears it, otherwise the admin's choice applies.
          -- No question marks in these comments: mysql2 fills them like any placeholder.
          email_bounced_at=CASE
            WHEN NOT (email <=> ?) THEN NULL
            WHEN ? IS NULL THEN email_bounced_at
            WHEN ? THEN COALESCE(email_bounced_at, NOW())
            ELSE NULL
          END,
          email=?,
          location=?,
          notes=?,
          playa_name=?,
          update_volunteer=true,
          world_name=?
        WHERE shiftboard_id=?`,
        [
          newEmail,
          bounced,
          bounced,
          newEmail,
          location,
          newNotes,
          playaName,
          newWorldName,
          shiftboardId,
        ]
      );

      return res.status(200).json({
        statusCode: 200,
        message: "OK",
      });
    }

    // delete (#209): erase the account. It cannot be undone, so: your own
    // only (no admin override), signed in as yourself (no bot acting for you),
    // and not on a shared tablet.
    // ------------------------------------------------------------
    case "DELETE": {
      const refuse = (statusCode: number, message: string) =>
        res.status(statusCode).json({ statusCode, message });
      if (session.shiftboardId !== Number(shiftboardId))
        return refuse(403, "You can only delete your own account.");
      if (
        isOnPlayaRequest(req.cookies) ||
        extractActingAsToken(req.headers.authorization)
      )
        return refuse(
          403,
          "Delete your account from your own device when you are off playa."
        );
      if (JSON.parse(req.body || "{}").confirm !== "DELETE")
        return refuse(400, "Type DELETE to confirm.");
      try {
        await eraseVolunteer(session.shiftboardId);
      } catch (error) {
        if (error instanceof EraseRefused) return refuse(409, error.message);
        throw error;
      }
      return res.status(200).json({ statusCode: 200, message: "OK" });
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

export default withAuth(volunteers);
