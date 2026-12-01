import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { withSystem } from "@/lib/actor";
import { pool } from "lib/database";

// #414: the app is the source of truth for Discord roles. The role-sync bot
// POSTs here (Bearer CRON_SECRET) and gets the roles flagged "Discord" on the
// Roles page, plus every linked volunteer with the flagged roles they hold
// (an empty list means: none of the managed roles). Read-only; what the bot
// does with it (create, add, remove, nickname) is decided on the bot side.
const discordRoles = async (_req: NextApiRequest, res: NextApiResponse) => {
  const [roles] = await pool.query<RowDataPacket[]>(
    `SELECT role_id AS id, role AS name FROM op_roles
    WHERE discord = true AND delete_role = false
    ORDER BY role_id`
  );
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT v.discord_user_id, v.playa_name, r.role_id
    FROM op_volunteers AS v
    LEFT JOIN (op_volunteer_roles AS vr
      JOIN op_roles AS r
        ON r.role_id = vr.role_id AND r.discord = true AND r.delete_role = false)
      ON vr.shiftboard_id = v.shiftboard_id AND vr.remove_role = false
    WHERE v.discord_user_id IS NOT NULL AND v.delete_volunteer = false
    ORDER BY v.discord_user_id, r.role_id`
  );
  const members = new Map<
    string,
    { discordUserId: string; playaName: string; roleIds: number[] }
  >();
  for (const { discord_user_id, playa_name, role_id } of rows) {
    const m = members.get(discord_user_id) ?? {
      discordUserId: discord_user_id,
      playaName: playa_name,
      roleIds: [] as number[],
    };
    if (role_id) m.roleIds.push(role_id);
    members.set(discord_user_id, m);
  }
  return res.status(200).json({ members: [...members.values()], roles });
};

export default withSystem("discord-roles", discordRoles);
