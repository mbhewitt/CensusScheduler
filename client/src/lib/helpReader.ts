import type { NextApiRequest } from "next";

import type { HelpReadable } from "@/lib/content";

// What GET /api/content needs from the help topic registry (#440), so the route
// and the "?" window decide from one source.
// ponytail: stub with nothing registered, so all help needs a session; the
// registry fills this in with its own audiences.
export const helpReader: (
  req: NextApiRequest
) => Promise<HelpReadable> = async () => () => undefined;
