import type { NextApiRequest, NextApiResponse } from "next";

import type { IReqToggleEmailUnsubscribed } from "@/components/types/volunteer-info";
import { setEmailUnsubscribed } from "@/lib/emailPreference";
import { withAuth } from "@/lib/withAuth";

// Toggles your own EmailUnsubscribed role (lib/emailPreference.ts).
const emailPreference = async (
  req: NextApiRequest,
  res: NextApiResponse,
  session: { shiftboardId: number }
) => {
  const { shiftboardId } = req.query;

  // Self-only: prevents an admin or anyone else from flipping this for
  // another volunteer. Admins can already manage roles directly on the
  // Roles page if they need to unsubscribe someone on their behalf.
  if (Number(shiftboardId) !== session.shiftboardId) {
    return res.status(403).json({
      statusCode: 403,
      message: "Forbidden",
    });
  }

  switch (req.method) {
    case "POST": {
      const { unsubscribed }: IReqToggleEmailUnsubscribed = JSON.parse(
        req.body
      );
      if (typeof unsubscribed !== "boolean") {
        return res.status(400).json({
          statusCode: 400,
          message: "unsubscribed must be true or false",
        });
      }
      await setEmailUnsubscribed(Number(shiftboardId), unsubscribed);

      return res.status(201).json({
        statusCode: 201,
        message: "Created",
      });
    }

    default: {
      return res.status(404).json({
        statusCode: 404,
        message: "Not found",
      });
    }
  }
};

export default withAuth(emailPreference);
