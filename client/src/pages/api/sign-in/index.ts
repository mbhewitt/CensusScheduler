import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IReqSignIn } from "@/components/types/sign-in";
import type { IResVolunteerAccount } from "@/components/types/volunteers";
import { isProvisionedDevice } from "@/lib/device";
import { buildSessionCookie } from "@/lib/session";
import { hasRole } from "@/lib/authz";
import { ROLE_NO_LOGIN_ID } from "@/constants";
import { pool } from "lib/database";

const signIn = async (req: NextApiRequest, res: NextApiResponse) => {
  // Passcode availability is based purely on whether this browser is an authed
  // tablet (the trusted-device cookie), NOT on the build's NEXT_PUBLIC_PIN_ENABLED
  // flag (per Mew 2026-08-21). That decouples passcode from the on-playa build
  // signal: the off-playa origin (PIN_ENABLED=false) still lets a *provisioned
  // tablet* passcode in, while everyone else can't. The device cookie is minted
  // only via the super-admin QR flow, so this is the real gate. See lib/device.ts.
  if (!isProvisionedDevice(req.cookies)) {
    return res.status(403).json({
      statusCode: 403,
      message: "This device is not authorized for passcode sign-in.",
    });
  }

  switch (req.method) {
    // post
    // ------------------------------------------------------------
    case "POST": {
      // check email and passcode credentials
      const body =
        typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {};
      const { passcode, shiftboardId }: IReqSignIn = body;
      const [dbVolunteerList] = await pool.query<RowDataPacket[]>(
        `SELECT
          core_crew,
          email,
          playa_name,
          shiftboard_id,
          world_name
        FROM op_volunteers
        WHERE passcode=?
        AND shiftboard_id=?
        AND delete_volunteer=false`,
        // Compared as text: MySQL's loose typing lets a number or boolean
        // match text it should not.
        [String(passcode), String(shiftboardId)]
      );
      const [volunteerFirst] = dbVolunteerList;

      // if credentials do not exist
      // then send error message. fetcherTrigger throws on non-2xx and SignIn's
      // catch surfaces this message verbatim as the error toast, so make it the
      // friendly, user-facing text (not a generic "Not found").
      if (!volunteerFirst) {
        return res.status(404).json({
          statusCode: 404,
          message: "Name / passcode combination is incorrect",
        });
      }

      // #848: excluded from logging in
      if (await hasRole(Number(shiftboardId), ROLE_NO_LOGIN_ID)) {
        return res.status(403).json({
          statusCode: 403,
          message: "Please contact Census",
        });
      }

      // else send the volunteer
      const [dbRoleList] = await pool.query<RowDataPacket[]>(
        `SELECT
          r.role,
          r.role_id
        FROM op_volunteer_roles AS vr
        JOIN op_roles AS r
        ON vr.role_id=r.role_id
        AND vr.remove_role=false
        AND r.delete_role=false
        WHERE vr.shiftboard_id=?`,
        [shiftboardId]
      );
      const resRoleList = dbRoleList.map(({ role, role_id }) => ({
        id: role_id,
        name: role,
      }));
      const resAccount: IResVolunteerAccount = {
        email: volunteerFirst.email,
        isCreated: volunteerFirst.create_volunteer,
        location: volunteerFirst.location,
        notes: volunteerFirst.notes,
        playaName: volunteerFirst.playa_name,
        roleList: resRoleList,
        shiftboardId: volunteerFirst.shiftboard_id,
        worldName: volunteerFirst.world_name,
      };

      // hotfix 2026-05-06: set the server-side session cookie so the
      // middleware (and API guards) recognize this user as authenticated.
      res.setHeader("Set-Cookie", buildSessionCookie(resAccount.shiftboardId));

      return res.status(200).json(resAccount);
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

export default signIn;
