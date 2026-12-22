import type { RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { actor, withSystem } from "@/lib/actor";
import { generatePasscode } from "@/utils/generatePasscode";
import { pool } from "lib/database";

// POST /api/cron/import-roster[?apply=1] (#812, Mew 2026-11-27: A). Gives
// everyone in the Shiftboard mirror (sb_pinfo) an app account under their
// Shiftboard id. Answers with counts only, and writes nothing without apply=1.
// Safe to re-run: ids already in the app are left alone. Never guesses: an
// email that is on another account, or current for two Shiftboard ids, leaves
// the person out for someone to sort out. No roles, no shifts, no email.
// Bearer CRON_SECRET; row history records "system: import-roster".

interface Person {
  bpguid: string | null;
  email: string; // current one, "" when Shiftboard has none
  emails: Set<string>; // every one they ever had, lower case
  firstName: string;
  firstSeen: string;
  id: number;
  lastName: string;
  playaName: string;
}

// The roster has no join date: valid_from is when the mirror first saw someone,
// for most people the day it was copied. Nobody imported is new, so the stored
// date is never later than this, which predates what the welcome emails count.
const LATEST_CREATED_AT = "2026-01-01 00:00:00";

const clean = (s: unknown) => String(s ?? "").trim();
const key = (email: unknown) => clean(email).toLowerCase();

const loadRoster = async () => {
  // newest row per id first: it holds the current name and email
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT shiftboard_id, email, first_name, last_name, playa_name, bpguid, valid_from
     FROM sb_pinfo WHERE shiftboard_id > 0
     ORDER BY shiftboard_id, (valid_to IS NULL) DESC, valid_from DESC`
  );
  const people = new Map<number, Person>();
  for (const row of rows) {
    const id = Number(row.shiftboard_id);
    let person = people.get(id);
    if (!person) {
      person = {
        bpguid: clean(row.bpguid) || null,
        email: clean(row.email),
        emails: new Set(),
        firstName: clean(row.first_name),
        firstSeen: row.valid_from,
        id,
        lastName: clean(row.last_name),
        playaName: clean(row.playa_name),
      };
      people.set(id, person);
    }
    if (row.valid_from < person.firstSeen) person.firstSeen = row.valid_from;
    if (key(row.email)) person.emails.add(key(row.email));
  }
  return [...people.values()];
};

const importRoster = async (req: NextApiRequest, res: NextApiResponse) => {
  const apply = req.query.apply === "1";
  const roster = await loadRoster();
  // deleted accounts count too: their ids and emails are still taken
  const [accounts] = await pool.query<RowDataPacket[]>(
    "SELECT shiftboard_id, email FROM op_volunteers"
  );
  const takenIds = new Set(accounts.map((a) => Number(a.shiftboard_id)));
  const takenEmails = new Set(accounts.map((a) => key(a.email)));
  const emailOwners = new Map<string, number>();
  for (const p of roster) {
    const email = key(p.email);
    if (email) emailOwners.set(email, (emailOwners.get(email) ?? 0) + 1);
  }

  const skipped = {
    alreadyInApp: 0,
    emailOnAnotherAccount: 0,
    emailSharedInShiftboard: 0,
    noEmail: 0,
    noName: 0,
  };
  const toImport: Person[] = [];
  for (const p of roster) {
    if (takenIds.has(p.id)) skipped.alreadyInApp++;
    // no email: a later Okta login could not be matched to the row
    else if (!p.email) skipped.noEmail++;
    else if (!p.playaName && !p.firstName) skipped.noName++;
    else if ([...p.emails].some((e) => takenEmails.has(e)))
      skipped.emailOnAnotherAccount++;
    else if ((emailOwners.get(key(p.email)) ?? 0) > 1)
      skipped.emailSharedInShiftboard++;
    else toImport.push(p);
  }

  if (apply && toImport.length) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const p of toImport) {
        // a row dated now would be welcomed as brand new at first sign-in
        await conn.query(
          `INSERT INTO op_volunteers (
            changed_by, shiftboard_id, playa_name, world_name, first_name,
            last_name, email, bpguid, passcode, create_volunteer, created_at
          ) VALUES (${actor()}, ?, ?, ?, ?, ?, ?, ?, ?, false, ?)`,
          [
            p.id,
            p.playaName || p.firstName,
            [p.firstName, p.lastName].filter(Boolean).join(" ") || p.playaName,
            p.firstName || null,
            p.lastName || null,
            p.email,
            p.bpguid,
            generatePasscode(),
            p.firstSeen && p.firstSeen < LATEST_CREATED_AT
              ? p.firstSeen
              : LATEST_CREATED_AT,
          ]
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  return res.status(200).json({
    applied: apply,
    imported: apply ? toImport.length : 0,
    roster: roster.length,
    skipped,
    toImport: toImport.length,
  });
};

export default withSystem("import-roster", importRoster);
