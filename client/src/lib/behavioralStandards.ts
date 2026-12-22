import type { NextApiRequest } from "next";

import { ROLE_BEHAVIORAL_STANDARDS_ID } from "@/constants";
import { hasRole } from "@/lib/authz";
import { isOnPlayaRequest } from "@/lib/onPlaya";

export const UNSIGNED_MESSAGE = "Sign the Behavioral Standards first.";

// #647: the server side of the redirect in Header.tsx. On playa (that build, or
// a provisioned tablet) a signed-in volunteer changes nothing until they have
// signed. Reading is left alone, and so is the off-playa web.
export const isHeldForBehavioralStandards = async (
  req: NextApiRequest,
  shiftboardId: number
): Promise<boolean> =>
  req.method !== "GET" &&
  req.method !== "HEAD" &&
  isOnPlayaRequest(req.cookies) &&
  !(await hasRole(shiftboardId, ROLE_BEHAVIORAL_STANDARDS_ID));
