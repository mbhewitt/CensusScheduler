import type { NextApiRequest, NextApiResponse } from "next";

import { ROLE_EMAIL_UNSUBSCRIBED_ID } from "@/constants";
import { actorStore, requestActor } from "@/lib/actor";
import { hasRole } from "@/lib/authz";
import { setEmailUnsubscribed } from "@/lib/emailPreference";
import { pool } from "lib/database";
import { accountForToken } from "lib/mail/unsubscribe";

// UX-23: no session here on purpose; the signed token ?t= is the whole
// authority, and all it can do is turn email off for one account. GET only
// reads (mail scanners open links), POST unsubscribes.
const mask = (email: string) => {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 1)}•••@${domain ?? ""}`;
};

const unsubscribe = async (req: NextApiRequest, res: NextApiResponse) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(404).json({ statusCode: 404, message: "Not found" });
  }
  const who = await accountForToken(pool, req.query.t);
  if (!who) {
    return res.status(400).json({
      statusCode: 400,
      message: "This unsubscribe link is not valid.",
    });
  }
  if (req.method === "POST") {
    await actorStore.run(requestActor(req, who.shiftboardId), () =>
      setEmailUnsubscribed(who.shiftboardId, true)
    );
  }
  return res.status(200).json({
    email: mask(who.email),
    unsubscribed: await hasRole(who.shiftboardId, ROLE_EMAIL_UNSUBSCRIBED_ID),
  });
};

export default unsubscribe;
