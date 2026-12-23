import { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import type { IResVolunteerAccount } from "@/components/types/volunteers";
import { isProvisionedDevice } from "@/lib/device";
import { generateNewUserShiftboardId } from "@/lib/newUserId";
import { pool } from "lib/database";
import { actor } from "@/lib/actor";

const account = async (req: NextApiRequest, res: NextApiResponse) => {
  switch (req.method) {
    // post
    // ------------------------------------------------------------
    case "POST": {
      // new accounts are made on a Census tablet, where the passcode they set
      // is used; everyone else signs in with their Burner Profile
      if (!isProvisionedDevice(req.cookies)) {
        return res.status(403).json({
          statusCode: 403,
          message:
            "New accounts are made on a Census tablet. Sign in with your Burner Profile instead.",
        });
      }

      // create volunteer account
      const { email, location, passcodeCreate, playaName, worldName } =
        JSON.parse(req.body);
      // #852, the sign-up form's rules: names, an email and a 4-digit passcode
      const text = (v: unknown) =>
        typeof v === "string" && v.trim() !== "" && v.length <= 255;
      if (
        !text(playaName) ||
        !text(worldName) ||
        !text(email) ||
        !/^[^\s@<>,]+@[^\s@<>,]+\.[^\s@<>,]+$/.test(String(email).trim()) ||
        !/^\d{4}$/.test(String(passcodeCreate ?? "")) ||
        (location != null &&
          (typeof location !== "string" || location.length > 255))
      ) {
        return res.status(400).json({ statusCode: 400, message: "Bad fields" });
      }

      // #207: refuse a second account for the same email (case-insensitive)
      const [dbEmailList] = await pool.query<RowDataPacket[]>(
        `SELECT shiftboard_id
        FROM op_volunteers
        WHERE LOWER(email)=LOWER(?)
          AND (delete_volunteer IS NULL OR delete_volunteer=false)
        LIMIT 1`,
        [String(email ?? "").trim()]
      );
      if (dbEmailList.length > 0) {
        return res.status(409).json({
          statusCode: 409,
          message:
            "An account with this email already exists. Try signing in instead.",
        });
      }

      const shiftboardIdNew = await generateNewUserShiftboardId();

      // insert new account row
      await pool.query<RowDataPacket[]>(
        `INSERT INTO op_volunteers (
          changed_by, create_volunteer,
          email,
          location,
          passcode,
          playa_name,
          shiftboard_id,
          world_name
        )
        VALUES (${actor()}, true, ?, ?, ?, ?, ?, ?)`,
        [email, location, passcodeCreate, playaName, shiftboardIdNew, worldName]
      );

      const resAccount: IResVolunteerAccount = {
        email,
        isCreated: true,
        location,
        notes: "",
        playaName,
        roleList: [],
        shiftboardId: shiftboardIdNew,
        worldName,
      };

      return res.status(201).json(resAccount);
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

export default account;
