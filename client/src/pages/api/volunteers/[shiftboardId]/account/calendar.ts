import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { NextApiRequest, NextApiResponse } from "next";

import { APP_BASE_URL } from "@/components/api/assignmentNotify";
import { actor } from "@/lib/actor";
import {
  calendarFeedEnabled,
  canManageFeed,
  hashFeedKey,
  newFeedKey,
} from "@/lib/calendarFeed";
import { withAuth } from "@/lib/withAuth";
import { pool } from "lib/database";

// GET: may I, and do I have a link. POST: make one (shown this once).
// DELETE: turn it off. Only ever your own: an admin can't make somebody's link.
const calendarLink = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const id = Number(req.query.shiftboardId);
  const own = session.shiftboardId === id && canManageFeed(req.cookies);

  // only for an account that signs in with a Burner Profile: a sign-up account
  // can be taken over by its real owner later, and a link must not survive that
  const [[row]] = own
    ? await pool.query<RowDataPacket[]>(
        `SELECT calendar_token_hash IS NOT NULL AS has_link FROM op_volunteers
        WHERE shiftboard_id=? AND delete_volunteer=false
        AND okta_id IS NOT NULL`,
        [id]
      )
    : [[undefined]];

  if (req.method === "GET") {
    return res
      .status(200)
      .json({ available: Boolean(row), hasLink: Boolean(row?.has_link) });
  }
  if (req.method !== "POST" && req.method !== "DELETE") {
    return res
      .status(405)
      .json({ statusCode: 405, message: "Method not allowed" });
  }
  // turning a link off must work even where one can't be made
  const mine = session.shiftboardId === id && calendarFeedEnabled();
  if (req.method === "DELETE" ? !mine : !row) {
    return res.status(403).json({
      statusCode: 403,
      message:
        "You can only manage your own calendar link, signed in with your Burner Profile on your own phone or computer.",
    });
  }

  const key = req.method === "POST" ? newFeedKey() : null;
  await pool.query<ResultSetHeader>(
    `UPDATE op_volunteers SET calendar_token_hash=?, changed_by=${actor()}
    WHERE shiftboard_id=?`,
    [key && hashFeedKey(key), id]
  );

  return res.status(200).json(
    key ? { url: `${APP_BASE_URL}/api/v1/feeds/shifts.ics?key=${key}` } : {}
  );
};

export default withAuth(calendarLink);
